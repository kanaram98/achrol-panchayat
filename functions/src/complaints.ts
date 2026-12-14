// Complaints: filing by villagers and the team's workflow (docs/05-api.md#filecomplaint, #complaints).
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import sharp from 'sharp';
import {
  bucket, callableOptions, COMPLAINT_NO, db, fail, isDeviceKey, isId, isStr, istYear,
} from './lib/app.js';
import { logActivity, VILLAGER } from './lib/activity.js';
import { normalisePhone, phoneKeyOf, readTicket, statusKeyOf } from './lib/crypto.js';
import { actorOf, hasPerm, requireMember, requirePradhan, type Caller, type Member } from './lib/guard.js';
import { getLimits } from './lib/limits.js';
import { fileSecrets } from './lib/params.js';
import { membersWith, pushToMembers } from './lib/push.js';

export const CATEGORIES = ['water', 'electricity', 'road', 'drain', 'sanitation', 'streetlight', 'other'] as const;
const CATEGORY_HI: Record<string, string> = {
  water: 'पानी / हैंडपंप', electricity: 'बिजली', road: 'सड़क', drain: 'नाली', sanitation: 'सफ़ाई', streetlight: 'स्ट्रीट लाइट', other: 'अन्य',
};
const STATUS_HI: Record<string, string> = {
  new: 'नई', assigned: 'सौंपी गई', in_progress: 'प्रगति पर', resolved: 'हल', rejected: 'अस्वीकार',
};

interface FileInput {
  ticket: string | null;
  anonymous: boolean;
  name: string | null;
  phone: string | null;
  ward: number;
  category: (typeof CATEGORIES)[number];
  description: string;
  landmark: string | null;
  location: { lat: number; lng: number } | null;
  photos: string[];
  deviceKey: string;
}

/** Decode, check and re-encode a photo: re-encoding drops EXIF/GPS and anything hidden in the file. */
async function cleanPhoto(b64: string, maxBytes: number): Promise<Buffer> {
  const raw = Buffer.from(b64.replace(/^data:image\/[a-z]+;base64,/, ''), 'base64');
  if (raw.length === 0 || raw.length > maxBytes) fail('invalid-argument', 'invalid-input', 'photo too large');
  try {
    return await sharp(raw, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
  } catch {
    fail('invalid-argument', 'invalid-input', 'not an image');
  }
}

export const fileComplaint = onCall<FileInput>(
  { ...callableOptions, secrets: fileSecrets, memory: '512MiB', timeoutSeconds: 60 },
  async (req) => {
    const d = req.data ?? ({} as FileInput);
    const limits = await getLimits();
    const village = (await db.doc('settings/village').get()).data();
    const wardCount = (village?.wardCount as number) ?? 11;

    // ---------- 1. validate ----------
    const anonymous = d.anonymous === true;
    const ok =
      isDeviceKey(d.deviceKey)
      && Number.isInteger(d.ward) && d.ward >= 1 && d.ward <= wardCount
      && CATEGORIES.includes(d.category)
      && isStr(d.description, 10, 2000)
      && (d.landmark == null || isStr(d.landmark, 0, 200))
      && (anonymous || isStr(d.name, 2, 60))
      && Array.isArray(d.photos ?? []) && (d.photos ?? []).length <= limits.maxPhotos
      && (d.photos ?? []).every((p) => typeof p === 'string')
      && (d.location == null || (
        typeof d.location.lat === 'number' && typeof d.location.lng === 'number'
        && Math.abs(d.location.lat) <= 90 && Math.abs(d.location.lng) <= 180));
    if (!ok) fail('invalid-argument', 'invalid-input');

    let phoneKey: string;
    let verified: boolean;
    let phone: string | null = null;
    let sessionFromTicket: string | null = null;
    // Last 4 digits, only to make the status-check key; an anonymous filer's number is never stored.
    let last4: string | null = null;
    if (d.ticket) {
      const t = readTicket(d.ticket);
      if (!t) fail('unauthenticated', 'ticket-invalid');
      phoneKey = t.pk;
      sessionFromTicket = t.s;
      verified = true;
      if (!anonymous) {
        // The number is needed so the team can call back; it must be the number that was verified.
        phone = normalisePhone(d.phone);
        if (!phone || phoneKeyOf(phone) !== t.pk) fail('unauthenticated', 'ticket-invalid');
      } else if (d.phone != null) {
        const p = normalisePhone(d.phone);
        if (!p || phoneKeyOf(p) !== t.pk) fail('unauthenticated', 'ticket-invalid');
        last4 = p.slice(-4);
      }
    } else {
      // No-WhatsApp fallback: named only, saved as "not verified".
      if (anonymous) fail('invalid-argument', 'invalid-input');
      phone = normalisePhone(d.phone);
      if (!phone) fail('invalid-argument', 'invalid-input');
      phoneKey = phoneKeyOf(phone);
      verified = false;
    }
    last4 = last4 ?? phone?.slice(-4) ?? null;

    // Re-encode photos before the transaction, so a bad file fails early and nothing is half-saved.
    const photos = await Promise.all((d.photos ?? []).map((p) => cleanPhoto(p, limits.maxPhotoBytes * 1.4)));

    // ---------- 2–4. one transaction ----------
    const year = istYear();
    const counterRef = db.doc(`counters/complaints-${year}`);
    const boxRef = db.doc('settings/box');
    const number = await db.runTransaction(async (tx) => {
      const box = (await tx.get(boxRef)).data();
      const sessionId = box?.isOpen ? (box.sessionId as string | null) : null;
      if (!sessionId) fail('failed-precondition', 'box-closed');
      if (sessionFromTicket && sessionFromTicket !== sessionId) fail('unauthenticated', 'ticket-invalid');

      const sessionRef = db.doc(`boxSessions/${sessionId}`);
      const filerRef = sessionRef.collection('filers').doc(phoneKey);
      const deviceRef = sessionRef.collection('devices').doc(d.deviceKey);
      const [filer, device, counter] = await Promise.all([tx.get(filerRef), tx.get(deviceRef), tx.get(counterRef)]);
      if (filer.exists) fail('already-exists', 'already-filed');
      if (!verified && (device.get('unverifiedCount') ?? 0) >= limits.unverifiedPerDevice) {
        fail('resource-exhausted', 'device-limit');
      }

      const seq = ((counter.get('seq') as number) ?? 0) + 1;
      const no = `ACH-${year}-${String(seq).padStart(4, '0')}`;
      const now = FieldValue.serverTimestamp();
      tx.set(counterRef, { seq }, { merge: true });
      tx.create(db.doc(`complaints/${no}`), {
        number: no, year, seq, boxSessionId: sessionId,
        category: d.category,
        description: d.description.trim(),
        ward: d.ward,
        landmark: d.landmark?.trim() || null,
        location: d.location ?? null,
        photos: [],
        anonymous,
        verified,
        complainant: anonymous ? null : { name: (d.name as string).trim(), phone },
        statusKey: last4 ? statusKeyOf(no, last4) : null,
        status: 'new',
        priority: 'normal',
        assigneeUid: null, assigneeName: null, assignedAt: null, assignedBy: null,
        resolution: null, rejection: null,
        createdAt: now, updatedAt: now,
      });
      tx.create(filerRef, { complaintNumber: no, at: now });
      if (!verified) tx.set(deviceRef, { unverifiedCount: FieldValue.increment(1), at: now }, { merge: true });
      tx.set(sessionRef, {
        counts: {
          total: FieldValue.increment(1),
          anonymous: FieldValue.increment(anonymous ? 1 : 0),
          unverified: FieldValue.increment(verified ? 0 : 1),
        },
      }, { merge: true });
      logActivity(VILLAGER, 'complaint.file', { type: 'complaint', id: no },
        `नई शिकायत ${no} · ${CATEGORY_HI[d.category]} · वार्ड ${d.ward}${anonymous ? ' · गुप्त' : ''}${verified ? '' : ' · सत्यापित नहीं'}`, tx);
      return no;
    });

    // ---------- 5. photos ----------
    if (photos.length) {
      try {
        const paths = await Promise.all(photos.map(async (buf, i) => {
          const path = `complaints/${number}/photos/${i + 1}.jpg`;
          await bucket().file(path).save(buf, { contentType: 'image/jpeg', resumable: false });
          return path;
        }));
        await db.doc(`complaints/${number}`).update({ photos: paths });
      } catch (e) {
        // The complaint itself is saved; a lost photo must not lose the complaint number.
        logger.error(`Photos for ${number} could not be saved`, e);
      }
    }

    // ---------- 6. tell the team (never with a name) ----------
    const to = anonymous ? await membersWith(null) : await membersWith('complaints.assign');
    await pushToMembers(to, {
      title: `नई शिकायत · वार्ड ${d.ward}`,
      body: `${number} · ${CATEGORY_HI[d.category]}`,
      link: `/staff/complaints/${number}`,
    }).catch((e) => logger.warn('push failed', e));

    return { number };
  },
);

// ======================================================================
// Team workflow
// ======================================================================

async function loadComplaint(number: unknown): Promise<{ ref: FirebaseFirestore.DocumentReference; c: DocumentData }> {
  if (typeof number !== 'string' || !COMPLAINT_NO.test(number)) fail('invalid-argument', 'invalid-input');
  const ref = db.doc(`complaints/${number}`);
  const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'not-found');
  return { ref, c: snap.data()! };
}

/** assign/reject: complaints.assign for named complaints; anonymous ones are the Pradhan's alone. */
function mayAssign(caller: Caller, c: DocumentData): void {
  if (c.anonymous ? caller.m.role !== 'pradhan' : !hasPerm(caller.m, 'complaints.assign')) {
    fail('permission-denied', 'no-permission');
  }
}

function note(ref: FirebaseFirestore.DocumentReference, caller: Caller, type: string, text: string, from: string | null = null, to: string | null = null) {
  return { ref: ref.collection('notes').doc(), data: { type, text: text.slice(0, 1000), from, to, by: actorOf(caller), at: FieldValue.serverTimestamp() } };
}

async function activeMember(uid: unknown): Promise<{ uid: string; m: Member }> {
  if (!isId(uid)) fail('invalid-argument', 'invalid-input');
  const snap = await db.doc(`members/${uid}`).get();
  if (!snap.exists || !(snap.get('active') as boolean)) fail('failed-precondition', 'assignee-inactive');
  return { uid, m: snap.data() as Member };
}

export const assignComplaint = onCall<{ number: string; assigneeUid: string; note?: string; priority?: string }>(callableOptions, async (req) => {
  const caller = await requireMember(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  mayAssign(caller, c);
  if (!['new', 'assigned', 'in_progress'].includes(c.status)) fail('failed-precondition', 'wrong-status');
  const who = await activeMember(req.data.assigneeUid);
  const priority = req.data.priority === 'urgent' ? 'urgent' : 'normal';
  const text = isStr(req.data.note, 0, 1000) ? req.data.note!.trim() : '';
  const n = note(ref, caller, 'assign', text, c.assigneeName ?? null, who.m.name);
  const batch = db.batch();
  batch.update(ref, {
    status: c.status === 'in_progress' ? 'in_progress' : 'assigned',
    priority, assigneeUid: who.uid, assigneeName: who.m.name,
    assignedAt: FieldValue.serverTimestamp(), assignedBy: caller.uid, updatedAt: FieldValue.serverTimestamp(),
  });
  batch.create(n.ref, n.data);
  await batch.commit();
  await logActivity(actorOf(caller), 'complaint.assign', { type: 'complaint', id: c.number },
    `शिकायत ${c.number} ${who.m.name} को सौंपी${priority === 'urgent' ? ' · ज़रूरी' : ''}`);
  await pushToMembers([who.uid], {
    title: priority === 'urgent' ? 'ज़रूरी शिकायत सौंपी गई' : 'आपको शिकायत सौंपी गई',
    body: `${c.number} · ${CATEGORY_HI[c.category]} · वार्ड ${c.ward}`,
    link: `/staff/complaints/${c.number}`,
    urgent: priority === 'urgent',
  }).catch(() => null);
  return { ok: true };
});

export const updateComplaint = onCall<{ number: string; status: 'in_progress' | 'resolved'; note?: string; resolutionPhotos?: string[] }>(callableOptions, async (req) => {
  const caller = await requireMember(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  if (caller.m.role !== 'pradhan' && c.assigneeUid !== caller.uid) fail('permission-denied', 'no-permission');
  const status = req.data.status;
  if (!['in_progress', 'resolved'].includes(status)) fail('invalid-argument', 'invalid-input');
  if (!['assigned', 'in_progress'].includes(c.status)) fail('failed-precondition', 'wrong-status');
  const text = isStr(req.data.note, 0, 1000) ? req.data.note!.trim() : '';
  if (status === 'resolved' && text.length < 3) fail('invalid-argument', 'note-required');
  const photos = req.data.resolutionPhotos ?? [];
  if (!Array.isArray(photos) || photos.length > 3
    || !photos.every((p) => typeof p === 'string' && p.startsWith(`complaints/${c.number}/resolution/`) && !p.includes('..'))) {
    fail('invalid-argument', 'invalid-input');
  }
  const n = note(ref, caller, 'status', text || STATUS_HI[status], c.status, status);
  const batch = db.batch();
  batch.update(ref, {
    status,
    updatedAt: FieldValue.serverTimestamp(),
    ...(status === 'resolved' ? { resolution: { note: text, photos, at: Timestamp.now(), by: caller.uid } } : {}),
  });
  batch.create(n.ref, n.data);
  await batch.commit();
  await logActivity(actorOf(caller), 'complaint.status', { type: 'complaint', id: c.number },
    `${c.number} को "${STATUS_HI[status]}" किया${text ? ` — ${text.slice(0, 120)}` : ''}`);
  if (caller.m.role !== 'pradhan') {
    await pushToMembers(await membersWith(null), {
      title: status === 'resolved' ? 'शिकायत हल हुई' : 'शिकायत पर काम शुरू',
      body: `${c.number} · ${caller.m.name}`,
      link: `/staff/complaints/${c.number}`,
    }).catch(() => null);
  }
  return { ok: true };
});

export const rejectComplaint = onCall<{ number: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requireMember(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  mayAssign(caller, c);
  if (!['new', 'assigned', 'in_progress'].includes(c.status)) fail('failed-precondition', 'wrong-status');
  if (!isStr(req.data.reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  const reason = req.data.reason.trim();
  const n = note(ref, caller, 'reject', reason, c.status, 'rejected');
  const batch = db.batch();
  batch.update(ref, {
    status: 'rejected',
    rejection: { reason, at: Timestamp.now(), by: caller.uid },
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.create(n.ref, n.data);
  await batch.commit();
  await logActivity(actorOf(caller), 'complaint.reject', { type: 'complaint', id: c.number }, `शिकायत ${c.number} अस्वीकार की — ${reason}`);
  return { ok: true };
});

export const reopenComplaint = onCall<{ number: string; assigneeUid?: string; note: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  if (!['resolved', 'rejected'].includes(c.status)) fail('failed-precondition', 'wrong-status');
  if (!isStr(req.data.note, 3, 1000)) fail('invalid-argument', 'invalid-input');
  const uid = req.data.assigneeUid ?? c.assigneeUid;
  const who = uid ? await activeMember(uid) : null;
  const n = note(ref, caller, 'reopen', req.data.note.trim(), c.status, who ? 'assigned' : 'new');
  const batch = db.batch();
  batch.update(ref, {
    status: who ? 'assigned' : 'new',
    assigneeUid: who?.uid ?? null, assigneeName: who?.m.name ?? null,
    assignedAt: who ? FieldValue.serverTimestamp() : null, assignedBy: who ? caller.uid : null,
    resolution: null, rejection: null, updatedAt: FieldValue.serverTimestamp(),
  });
  batch.create(n.ref, n.data);
  await batch.commit();
  await logActivity(actorOf(caller), 'complaint.reopen', { type: 'complaint', id: c.number }, `शिकायत ${c.number} दोबारा खोली`);
  if (who) await pushToMembers([who.uid], { title: 'शिकायत दोबारा खोली गई', body: c.number, link: `/staff/complaints/${c.number}` }).catch(() => null);
  return { ok: true };
});

export const addComplaintNote = onCall<{ number: string; text: string }>(callableOptions, async (req) => {
  const caller = await requireMember(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  if (caller.m.role !== 'pradhan' && c.assigneeUid !== caller.uid) fail('permission-denied', 'no-permission');
  if (!isStr(req.data.text, 1, 1000)) fail('invalid-argument', 'invalid-input');
  const n = note(ref, caller, 'note', req.data.text.trim());
  const batch = db.batch();
  batch.create(n.ref, n.data);
  batch.update(ref, { updatedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  await logActivity(actorOf(caller), 'complaint.note', { type: 'complaint', id: c.number },
    `${c.number} पर नोट — ${req.data.text.trim().slice(0, 120)}`);
  return { ok: true };
});

export const deleteComplaint = onCall<{ number: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { ref, c } = await loadComplaint(req.data?.number);
  if (!isStr(req.data.reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  await db.recursiveDelete(ref);
  await bucket().deleteFiles({ prefix: `complaints/${c.number}/` }).catch(() => null);
  await logActivity(actorOf(caller), 'complaint.delete', { type: 'complaint', id: c.number },
    `शिकायत ${c.number} हटाई — कारण: ${req.data.reason.trim()}`);
  return { ok: true };
});

// Re-exported for other modules that need the Hindi labels.
export { CATEGORY_HI, STATUS_HI };

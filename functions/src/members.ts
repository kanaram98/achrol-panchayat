// Members and permissions: Pradhan only (docs/05-api.md#members, docs/02-roles-permissions.md).
import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { auth, bucket, callableOptions, db, fail, i18nInput, isId, isStr } from './lib/app.js';
import { logActivity } from './lib/activity.js';
import { normalisePhone } from './lib/crypto.js';
import { actorOf, PERMS, requirePradhan, type Member, type Perm } from './lib/guard.js';

const ROLE_HI: Record<string, string> = { pradhan: 'प्रधान', staff: 'स्टाफ', ward: 'वार्ड पंच' };

async function teamCardOf(uid: string) {
  const snap = await db.collection('team').where('memberUid', '==', uid).limit(1).get();
  return snap.empty ? null : snap.docs[0];
}

/** Finds or creates the Auth user for a phone number; the uid is also the members/{uid} id. */
async function authUserFor(phone: string, name: string, uid?: string): Promise<string> {
  try {
    const existing = await auth.getUserByPhoneNumber(phone);
    if (uid && existing.uid !== uid) fail('already-exists', 'phone-taken');
    return existing.uid;
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
  }
  if (uid) {
    await auth.updateUser(uid, { phoneNumber: phone, displayName: name }).catch(async (e) => {
      if ((e as { code?: string }).code === 'auth/user-not-found') await auth.createUser({ uid, phoneNumber: phone, displayName: name });
      else throw e;
    });
    return uid;
  }
  return (await auth.createUser({ phoneNumber: phone, displayName: name })).uid;
}

interface UpsertInput {
  uid?: string;
  name: string;
  phone: string;
  role: 'staff' | 'ward';
  ward?: number | null;
  designation: { hi: string; en?: string };
  perms: Partial<Record<Perm, boolean>>;
}

export const upsertMember = onCall<UpsertInput>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const d = req.data ?? ({} as UpsertInput);
  const phone = normalisePhone(d.phone);
  const wardCount = ((await db.doc('settings/village').get()).get('wardCount') as number) ?? 11;
  const isNew = !d.uid;
  if (!isNew && !isId(d.uid)) fail('invalid-argument', 'invalid-input');
  if (!isStr(d.name, 2, 60) || !phone) fail('invalid-argument', 'invalid-input');
  const existingDoc = isNew ? null : await db.doc(`members/${d.uid}`).get();
  if (existingDoc && !existingDoc.exists) fail('not-found', 'not-found');
  const current = existingDoc?.data() as Member | undefined;
  // The Pradhan's own record keeps its role; roles are changed only by transferPradhan.
  const role = current?.role === 'pradhan' ? 'pradhan' : d.role;
  if (!['staff', 'ward', 'pradhan'].includes(role)) fail('invalid-argument', 'invalid-input');
  const ward = role === 'ward' || d.ward != null ? Number(d.ward) : null;
  if (role === 'ward' && !(Number.isInteger(ward) && ward! >= 1 && ward! <= wardCount)) fail('invalid-argument', 'invalid-input');
  const designation = i18nInput(d.designation, 80)!;
  const perms: Partial<Record<Perm, true>> = {};
  for (const p of PERMS) if (d.perms?.[p] === true) perms[p] = true;

  const dup = await db.collection('members').where('phone', '==', phone).limit(2).get();
  if (dup.docs.some((x) => x.id !== d.uid)) fail('already-exists', 'phone-taken');

  const name = d.name.trim();
  const uid = await authUserFor(phone, name, d.uid);
  const memberRef = db.doc(`members/${uid}`);
  const now = FieldValue.serverTimestamp();
  const card = isNew ? null : await teamCardOf(uid);
  const batch = db.batch();
  const fields = { name, phone, role, ward: Number.isInteger(ward) ? ward : null, designation, perms: role === 'pradhan' ? {} : perms };
  if (isNew) {
    batch.create(memberRef, { ...fields, active: true, lastLoginAt: null, createdAt: now, createdBy: caller.uid, updatedAt: now, updatedBy: caller.uid });
    // Every member gets a public Team card they keep up themselves.
    batch.create(db.collection('team').doc(), {
      group: role === 'ward' ? 'ward' : 'office', name: { hi: name }, designation, ward: fields.ward, phone, showPhone: true,
      address: null, showAddress: true, photoPath: null, message: null, hours: null,
      order: role === 'ward' ? 100 + (fields.ward ?? 0) : 60, memberUid: uid, updatedAt: now, updatedBy: caller.uid,
    });
  } else {
    batch.update(memberRef, { ...fields, updatedAt: now, updatedBy: caller.uid });
    if (card) batch.update(card.ref, { name: { ...card.get('name'), hi: name }, designation, ward: fields.ward, phone, updatedAt: now, updatedBy: caller.uid });
  }
  await batch.commit();

  const permList = Object.keys(perms).join(', ') || 'कोई नहीं';
  await logActivity(actorOf(caller), isNew ? 'member.add' : 'member.update', { type: 'member', id: uid },
    isNew
      ? `नया सदस्य जोड़ा — ${name} (${ROLE_HI[role]}${fields.ward ? `, वार्ड ${fields.ward}` : ''}) · अनुमति: ${permList}`
      : `${name} की जानकारी/अनुमतियां बदलीं · अनुमति: ${permList}`);
  return { uid };
});

export const setMemberActive = onCall<{ uid: string; active: boolean }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { uid, active } = req.data ?? ({} as { uid: string; active: boolean });
  if (!isId(uid) || typeof active !== 'boolean') fail('invalid-argument', 'invalid-input');
  if (uid === caller.uid) fail('failed-precondition', 'not-yourself');
  const ref = db.doc(`members/${uid}`);
  const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'not-found');
  await ref.update({ active, updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
  if (!active) {
    await auth.revokeRefreshTokens(uid).catch(() => null);
    const devices = await ref.collection('devices').get();
    await Promise.all(devices.docs.map((x) => x.ref.delete()));
  }
  await logActivity(actorOf(caller), active ? 'member.update' : 'member.deactivate', { type: 'member', id: uid },
    `${snap.get('name')} का खाता ${active ? 'फिर से चालू' : 'निष्क्रिय'} किया`);
  return { ok: true };
});

export const deleteMember = onCall<{ uid: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const uid = req.data?.uid;
  if (!isId(uid)) fail('invalid-argument', 'invalid-input');
  if (uid === caller.uid) fail('failed-precondition', 'not-yourself');
  const ref = db.doc(`members/${uid}`);
  const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'not-found');
  const open = await db.collection('complaints').where('assigneeUid', '==', uid)
    .where('status', 'in', ['assigned', 'in_progress']).limit(1).get();
  if (!open.empty) fail('failed-precondition', 'has-open-complaints');
  const card = await teamCardOf(uid);
  await db.recursiveDelete(ref);
  if (card) {
    await card.ref.delete();
    await bucket().deleteFiles({ prefix: `public/team/${card.id}/` }).catch(() => null);
  }
  await auth.deleteUser(uid).catch(() => null);
  await logActivity(actorOf(caller), 'member.delete', { type: 'member', id: uid }, `सदस्य हटाया — ${snap.get('name')}`);
  return { ok: true };
});

export const transferPradhan = onCall<{ toUid: string; oldRole: 'staff' | 'inactive' }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  // A fresh WhatsApp code is required: the app signs in again just before this call.
  const authTime = Number(req.auth?.token.auth_time ?? 0) * 1000;
  if (Date.now() - authTime > 5 * 60_000) fail('unauthenticated', 'recent-login-required');
  const { toUid, oldRole } = req.data ?? ({} as { toUid: string; oldRole: 'staff' | 'inactive' });
  if (!isId(toUid) || toUid === caller.uid || !['staff', 'inactive'].includes(oldRole)) fail('invalid-argument', 'invalid-input');
  const toRef = db.doc(`members/${toUid}`);
  const to = await toRef.get();
  if (!to.exists || !to.get('active')) fail('failed-precondition', 'assignee-inactive');

  const [oldCard, newCard] = await Promise.all([teamCardOf(caller.uid), teamCardOf(toUid)]);
  const now = FieldValue.serverTimestamp();
  const sarpanch = { hi: 'सरपंच', en: 'Sarpanch' };
  const former = { hi: 'पूर्व सरपंच', en: 'Former Sarpanch' };
  const batch = db.batch();
  batch.update(toRef, { role: 'pradhan', perms: {}, designation: sarpanch, updatedAt: now, updatedBy: caller.uid });
  batch.update(db.doc(`members/${caller.uid}`), {
    role: 'staff', perms: {}, designation: former, active: oldRole === 'staff', updatedAt: now, updatedBy: caller.uid,
  });
  // The top card of the Team page moves to the new Pradhan.
  if (newCard) batch.update(newCard.ref, { group: 'head', designation: sarpanch, order: 1, updatedAt: now, updatedBy: caller.uid });
  if (oldCard) batch.update(oldCard.ref, { group: 'office', designation: former, order: 59, updatedAt: now, updatedBy: caller.uid });
  await batch.commit();
  if (oldRole === 'inactive') await auth.revokeRefreshTokens(caller.uid).catch(() => null);
  await logActivity(actorOf(caller), 'pradhan.transfer', { type: 'member', id: toUid },
    `${caller.m.name} ने प्रधान पद ${to.get('name')} को सौंपा · पुराना खाता: ${oldRole === 'staff' ? 'स्टाफ (बिना अनुमति)' : 'निष्क्रिय'}`);
  return { ok: true };
});

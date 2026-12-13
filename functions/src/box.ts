// Complaint box: opened and closed by hand (docs/05-api.md#complaint-box), with an optional auto-close time.
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { callableOptions, db, fail, i18nInput, istDay, REGION } from './lib/app.js';
import { logActivity, SYSTEM, type Actor } from './lib/activity.js';
import { actorOf, requirePerm } from './lib/guard.js';
import { pushToTopics } from './lib/push.js';

/** "शाम 6:00" — Hindi part of day instead of am/pm. */
function timeHi(d: Date): string {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(d).split(':').map(Number);
  const part = h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात';
  return `${part} ${h % 12 || 12}:${String(m).padStart(2, '0')}`;
}
const dateHi = (d: Date) => new Intl.DateTimeFormat('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' }).format(d);
const dateEn = (d: Date) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(d);

interface OpenInput { closesAt?: string | null; message?: { hi: string; en?: string } | null; notify: boolean }

export const openBox = onCall<OpenInput>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'box.control');
  const message = i18nInput(req.data?.message, 300, false);
  let closesAt: Date | null = null;
  if (req.data?.closesAt) {
    closesAt = new Date(req.data.closesAt);
    const ms = closesAt.getTime() - Date.now();
    if (Number.isNaN(ms) || ms < 15 * 60_000 || ms > 31 * 86400_000) fail('invalid-argument', 'invalid-input');
  }
  const boxRef = db.doc('settings/box');
  const sessionRef = db.collection('boxSessions').doc(`S-${istDay()}-${Math.random().toString(36).slice(2, 6)}`);
  const noticeRef = db.collection('notices').doc();
  const by = { uid: caller.uid, name: caller.m.name };
  const notify = req.data?.notify !== false;

  await db.runTransaction(async (tx) => {
    const box = (await tx.get(boxRef)).data();
    if (box?.isOpen) fail('failed-precondition', 'box-open');
    const now = FieldValue.serverTimestamp();
    tx.create(sessionRef, {
      openedAt: now, openedBy: by, closedAt: null, closedBy: null, autoClosed: false,
      closesAt: closesAt ? Timestamp.fromDate(closesAt) : null, reminderSent: false,
      counts: { total: 0, anonymous: 0, unverified: 0 }, noticeId: noticeRef.id,
    });
    tx.set(boxRef, {
      isOpen: true, sessionId: sessionRef.id, openedAt: now, openedBy: by,
      closesAt: closesAt ? Timestamp.fromDate(closesAt) : null,
      message: message ?? null, nextOpening: null, lastClosedAt: box?.lastClosedAt ?? null, updatedAt: now,
    });
    // The "box is open" notice; onNoticeWritten sends the push when notify is on.
    tx.create(noticeRef, {
      title: { hi: 'शिकायत पेटी खुल गई है', en: 'The complaint box is open' },
      body: {
        hi: `अपनी शिकायत अभी दर्ज करें।${closesAt ? ` पेटी ${dateHi(closesAt)} को ${timeHi(closesAt)} बजे बंद होगी।` : ''}${message ? `\n\n${message.hi}` : ''}`,
        en: `File your complaint now.${closesAt ? ` The box closes on ${dateEn(closesAt)}.` : ''}${message?.en ? `\n\n${message.en}` : ''}`,
      },
      category: 'box', wards: [], audioPath: null, attachments: [], pinned: true, status: 'published', notify,
      publishedAt: now, expiresAt: closesAt ? Timestamp.fromDate(closesAt) : null, event: null, source: null,
      createdBy: caller.uid, createdAt: now, updatedAt: now,
    });
    logActivity(actorOf(caller), 'box.open', { type: 'box', id: sessionRef.id },
      `शिकायत पेटी खोली${closesAt ? ` — ${dateHi(closesAt)} को ${timeHi(closesAt)} बजे अपने-आप बंद होगी` : ''}${notify ? ' · सबको सूचना भेजी' : ''}`, tx);
  });
  return { sessionId: sessionRef.id };
});

async function close(actor: Actor & { uid: string | null }, nextOpening: { hi: string; en?: string } | null, auto: boolean) {
  const boxRef = db.doc('settings/box');
  return db.runTransaction(async (tx) => {
    const box = (await tx.get(boxRef)).data();
    if (!box?.isOpen || !box.sessionId) return false;
    const sessionRef = db.doc(`boxSessions/${box.sessionId}`);
    const session = (await tx.get(sessionRef)).data();
    const now = FieldValue.serverTimestamp();
    tx.update(sessionRef, {
      closedAt: now, closedBy: actor.uid ? { uid: actor.uid, name: actor.name } : null, autoClosed: auto,
    });
    tx.set(boxRef, {
      isOpen: false, sessionId: null, openedAt: null, openedBy: null, closesAt: null, message: null,
      nextOpening, lastClosedAt: now, updatedAt: now,
    });
    // Take the "box is open" notice off the board.
    if (session?.noticeId) tx.update(db.doc(`notices/${session.noticeId}`), { status: 'draft', pinned: false, updatedAt: now });
    const n = session?.counts?.total ?? 0;
    logActivity(actor, auto ? 'box.autoClose' : 'box.close', { type: 'box', id: box.sessionId },
      `शिकायत पेटी ${auto ? 'अपने-आप ' : ''}बंद हुई — इस बार ${n} शिकायतें`, tx);
    return true;
  });
}

export const closeBox = onCall<{ nextOpening?: { hi: string; en?: string } | null }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'box.control');
  const nextOpening = i18nInput(req.data?.nextOpening, 200, false);
  const closed = await close(actorOf(caller), nextOpening, false);
  if (!closed) fail('failed-precondition', 'box-closed');
  return { ok: true };
});

/** Every 10 minutes: close the box when its time is up; remind villagers an hour before. */
export const autoCloseBox = onSchedule({ schedule: 'every 10 minutes', region: REGION, timeZone: 'Asia/Kolkata' }, async () => {
  const box = (await db.doc('settings/box').get()).data();
  if (!box?.isOpen || !box.closesAt || !box.sessionId) return;
  const closesAt = (box.closesAt as Timestamp).toDate();
  const left = closesAt.getTime() - Date.now();
  if (left <= 0) {
    await close(SYSTEM, null, true);
    return;
  }
  if (left <= 3600_000) {
    const sessionRef = db.doc(`boxSessions/${box.sessionId}`);
    const first = await db.runTransaction(async (tx) => {
      const s = await tx.get(sessionRef);
      if (s.get('reminderSent')) return false;
      tx.update(sessionRef, { reminderSent: true });
      return true;
    });
    if (first) {
      await pushToTopics(['all'], {
        title: 'शिकायत पेटी जल्द बंद होगी',
        body: `पेटी आज ${timeHi(closesAt)} बजे बंद होगी`,
        link: '/complaint',
      });
    }
  }
});

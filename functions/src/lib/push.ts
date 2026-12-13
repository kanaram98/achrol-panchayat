// Push notifications through Firebase Cloud Messaging (docs/06-auth-otp-notifications.md).
// The emulator has no FCM, so there the message is only logged.
import { logger } from 'firebase-functions';
import { db, isEmulator, messaging } from './app.js';
import { hasPerm, type Member, type Perm } from './guard.js';

export interface PushMessage { title: string; body: string; link: string; urgent?: boolean }

const webpush = (m: PushMessage) => ({
  headers: { Urgency: m.urgent ? 'high' : 'normal', TTL: String(m.urgent ? 6 * 3600 : 24 * 3600) },
  notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', lang: 'hi' },
  fcmOptions: { link: m.link },
});

export async function pushToTopics(topics: string[], m: PushMessage): Promise<void> {
  if (topics.length === 0) return;
  if (isEmulator) {
    logger.info(`[push] topics ${topics.join(', ')}: ${m.title} — ${m.body}`);
    return;
  }
  // One message per topic (a condition can name at most 5 topics); a phone is subscribed to "all"
  // and its own ward only, so ward notices go to the ward topics and village-wide ones to "all".
  await Promise.all(topics.map((topic) =>
    messaging.send({ topic, notification: { title: m.title, body: m.body }, webpush: webpush(m) })
      .catch((e) => logger.warn(`push to ${topic} failed`, e))));
}

/** Push to members' own devices (members/{uid}/devices); removes tokens FCM reports as dead. */
export async function pushToMembers(uids: string[], m: PushMessage): Promise<void> {
  const unique = [...new Set(uids)];
  if (unique.length === 0) return;
  if (isEmulator) {
    logger.info(`[push] members ${unique.join(', ')}: ${m.title} — ${m.body}`);
    return;
  }
  const devices = (await Promise.all(unique.map((uid) => db.collection(`members/${uid}/devices`).get()))).flatMap((s) => s.docs);
  if (devices.length === 0) return;
  const res = await messaging.sendEachForMulticast({
    tokens: devices.map((d) => d.get('token') as string),
    notification: { title: m.title, body: m.body },
    webpush: webpush(m),
  });
  await Promise.all(res.responses.map((r, i) => {
    const code = r.error?.code ?? '';
    if (code.includes('registration-token-not-registered') || code.includes('invalid-argument')) return devices[i].ref.delete();
    return null;
  }));
}

/** Active members holding a permission (the Pradhan always counts). */
export async function membersWith(perm: Perm | null): Promise<string[]> {
  const snap = await db.collection('members').where('active', '==', true).get();
  return snap.docs.filter((d) => {
    const m = d.data() as Member;
    return perm ? hasPerm(m, perm) : m.role === 'pradhan';
  }).map((d) => d.id);
}

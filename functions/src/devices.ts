// registerDevice: saves a push token and subscribes it to topics (docs/05-api.md#registerdevice).
import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import { callableOptions, db, fail, isEmulator, messaging } from './lib/app.js';

interface Input { token: string; ward: number | null; previousWard?: number | null; platform?: string }

export const registerDevice = onCall<Input>(callableOptions, async (req) => {
  const { token, ward, previousWard } = req.data ?? ({} as Input);
  const wardCount = ((await db.doc('settings/village').get()).get('wardCount') as number) ?? 11;
  const okWard = (w: unknown) => w == null || (Number.isInteger(w) && (w as number) >= 1 && (w as number) <= wardCount);
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096 || !okWard(ward) || !okWard(previousWard)) {
    fail('invalid-argument', 'invalid-input');
  }
  const topics = ['all', ...(ward ? [`ward-${ward}`] : [])];
  if (isEmulator) {
    logger.info(`[push] device subscribed to ${topics.join(', ')}`);
  } else {
    await Promise.all(topics.map((t) => messaging.subscribeToTopic(token, t)));
    if (previousWard && previousWard !== ward) await messaging.unsubscribeFromTopic(token, `ward-${previousWard}`);
  }

  // Members also get direct messages (a complaint assigned to them, etc.).
  const uid = req.auth?.uid;
  if (uid && (await db.doc(`members/${uid}`).get()).get('active') === true) {
    const id = createHash('sha256').update(token).digest('hex').slice(0, 40);
    const platform = ['android', 'ios', 'desktop'].includes(req.data.platform ?? '') ? req.data.platform : 'android';
    await db.doc(`members/${uid}/devices/${id}`).set({ token, platform, updatedAt: FieldValue.serverTimestamp() });
  }
  return { topics };
});

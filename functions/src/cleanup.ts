// dailyCleanup (docs/03-database-schema.md#data-retention).
import { Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { db, REGION } from './lib/app.js';

const DAY = 86400_000;

export const dailyCleanup = onSchedule({ schedule: '0 3 * * *', timeZone: 'Asia/Kolkata', region: REGION }, async () => {
  // Who filed in a session (phone keys and device keys): kept 30 days after the box closes.
  const old = await db.collection('boxSessions').where('closedAt', '<', Timestamp.fromMillis(Date.now() - 30 * DAY)).get();
  let sessions = 0;
  for (const s of old.docs) {
    for (const sub of ['filers', 'devices']) {
      const snap = await s.ref.collection(sub).limit(1).get();
      if (!snap.empty) {
        await db.recursiveDelete(s.ref.collection(sub));
        sessions++;
      }
    }
  }

  // Activity log: 2 years.
  const twoYears = await db.collection('activity').where('at', '<', Timestamp.fromMillis(Date.now() - 730 * DAY)).limit(500).get();
  await Promise.all(twoYears.docs.map((d) => d.ref.delete()));

  // Per-device OTP counters and old daily OTP counters.
  const devices = await db.collection('otpDevices').where('expiresAt', '<', Timestamp.now()).limit(500).get();
  await Promise.all(devices.docs.map((d) => d.ref.delete()));
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString().slice(0, 10);
  const counters = await db.collection('counters').where('__name__', '<', db.doc(`counters/otp-${weekAgo}`)).get();
  await Promise.all(counters.docs.filter((d) => d.id.startsWith('otp-')).map((d) => d.ref.delete()));

  // Status-check counters (wrong tries per complaint, checks per phone): only today's are used.
  const checks = await db.collection('statusChecks').where('day', '<', weekAgo).limit(500).get();
  await Promise.all(checks.docs.map((d) => d.ref.delete()));

  logger.info(`cleanup: ${sessions} session lists, ${twoYears.size} activity, ${devices.size} otp devices, ${checks.size} status checks`);
});

// complaintStatus: a villager checks a complaint with its number and the last 4 digits of the
// mobile it was filed from (docs/05-api.md#complaintstatus). Status only: never notes, names or
// who it is assigned to. A resolved complaint also returns its "after" photos, if the team added any.
import { FieldValue, type Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import sharp from 'sharp';
import { bucket, callableOptions, COMPLAINT_NO, db, fail, isDeviceKey, istDay } from './lib/app.js';
import { sameString, statusKeyOf } from './lib/crypto.js';
import { PHONE_HMAC_KEY } from './lib/params.js';

/** Wrong tries allowed per complaint number per day (10,000 possible digit sets). */
const MAX_FAILS_PER_NUMBER = 5;
/** Checks allowed per phone per day, right or wrong. */
const MAX_CHECKS_PER_DEVICE = 20;

interface StatusInput { number: string; last4: string; deviceKey: string }
type Status = 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
export interface StatusResult {
  number: string;
  category: string;
  ward: number;
  status: Status;
  filedAt: number;
  statusAt: number;
  photos: string[];
}

const ms = (t: unknown): number | null => (t && typeof (t as Timestamp).toMillis === 'function' ? (t as Timestamp).toMillis() : null);

/** A small copy of a resolution photo, as a data URL (the files themselves are team-only). */
async function smallPhoto(path: string): Promise<string | null> {
  try {
    const [buf] = await bucket().file(path).download();
    const out = await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 72, mozjpeg: true })
      .toBuffer();
    return `data:image/jpeg;base64,${out.toString('base64')}`;
  } catch (e) {
    logger.warn(`status photo ${path} could not be read`, e);
    return null;
  }
}

export const complaintStatus = onCall<StatusInput>(
  { ...callableOptions, secrets: [PHONE_HMAC_KEY], memory: '512MiB' },
  async (req): Promise<StatusResult> => {
    const d = req.data ?? ({} as StatusInput);
    const number = typeof d.number === 'string' ? d.number.trim().toUpperCase() : '';
    if (!COMPLAINT_NO.test(number) || typeof d.last4 !== 'string' || !/^\d{4}$/.test(d.last4) || !isDeviceKey(d.deviceKey)) {
      fail('invalid-argument', 'invalid-input');
    }

    const day = istDay();
    const numRef = db.doc(`statusChecks/n-${number}`);
    const devRef = db.doc(`statusChecks/d-${d.deviceKey}`);
    const [numSnap, devSnap] = await Promise.all([numRef.get(), devRef.get()]);
    const fails = numSnap.get('day') === day ? ((numSnap.get('fails') as number) ?? 0) : 0;
    const checks = devSnap.get('day') === day ? ((devSnap.get('count') as number) ?? 0) : 0;
    if (fails >= MAX_FAILS_PER_NUMBER) fail('resource-exhausted', 'status-locked');
    if (checks >= MAX_CHECKS_PER_DEVICE) fail('resource-exhausted', 'status-too-many');
    await devRef.set(checks ? { day, count: FieldValue.increment(1) } : { day, count: 1 }, { merge: true });

    const snap = await db.doc(`complaints/${number}`).get();
    const c = snap.data();
    // Same answer for "no such complaint" and "wrong digits", so numbers cannot be probed.
    let match = false;
    if (c) {
      if (typeof c.statusKey === 'string') match = sameString(c.statusKey, statusKeyOf(number, d.last4));
      else if (typeof c.complainant?.phone === 'string') match = c.complainant.phone.slice(-4) === d.last4;
    }
    if (!match) {
      await numRef.set(fails ? { day, fails: FieldValue.increment(1) } : { day, fails: 1 }, { merge: true });
      fail('not-found', fails + 1 >= MAX_FAILS_PER_NUMBER ? 'status-locked' : 'status-mismatch');
    }

    const status = c!.status as Status;
    const filedAt = ms(c!.createdAt) ?? Date.now();
    const statusAt =
      (status === 'resolved' ? ms(c!.resolution?.at)
        : status === 'rejected' ? ms(c!.rejection?.at)
        : status === 'assigned' ? ms(c!.assignedAt)
        : status === 'in_progress' ? ms(c!.updatedAt)
        : null) ?? filedAt;
    const paths: string[] = status === 'resolved' && Array.isArray(c!.resolution?.photos) ? c!.resolution.photos.slice(0, 3) : [];
    const photos = (await Promise.all(paths.map(smallPhoto))).filter((p): p is string => !!p);

    return { number, category: c!.category, ward: c!.ward, status, filedAt, statusAt, photos };
  },
);

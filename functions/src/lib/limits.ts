import { db } from './app.js';

/** settings/limits with the documented defaults (docs/03-database-schema.md#settingslimits). */
export const DEFAULT_LIMITS = {
  otpTtlSec: 300,
  otpResendAfterSec: 30,
  otpMaxSendsPerNumberPerDay: 5,
  otpMaxSendsPerDevicePerDay: 5,
  otpMaxVerifyAttempts: 5,
  otpDailyCap: 300,
  ticketTtlMin: 30,
  maxPhotos: 3,
  maxPhotoBytes: 1048576,
  unverifiedPerDevice: 1,
};
export type Limits = typeof DEFAULT_LIMITS;

let cache: { at: number; value: Limits } | null = null;

export async function getLimits(): Promise<Limits> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  const snap = await db.doc('settings/limits').get();
  const value = { ...DEFAULT_LIMITS, ...(snap.data() ?? {}) } as Limits;
  cache = { at: Date.now(), value };
  return value;
}

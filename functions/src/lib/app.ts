import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, type CallableOptions } from 'firebase-functions/v2/https';

if (getApps().length === 0) initializeApp();

export const db = getFirestore();
export const auth = getAuth();
export const messaging = getMessaging();
export const bucket = () => getStorage().bucket();

export const REGION = 'asia-south1';

/** True when running in the Firebase emulator suite. */
export const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

/**
 * Options shared by every callable (docs/05-api.md). App Check is switched on per project
 * with ENFORCE_APP_CHECK=true in functions/.env.<project> (on for production, off for the test project).
 */
export const callableOptions: CallableOptions = {
  region: REGION,
  enforceAppCheck: !isEmulator && process.env.ENFORCE_APP_CHECK === 'true',
  maxInstances: 5,
};

/** Throw an HttpsError carrying a `reason` the app maps to a Hindi message. */
export function fail(code: ConstructorParameters<typeof HttpsError>[0], reason: string, message = reason, extra: Record<string, unknown> = {}): never {
  throw new HttpsError(code, message, { reason, ...extra });
}

/** Today's date in India as YYYY-MM-DD (daily limits reset at IST midnight). */
export function istDay(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

/** The year in India (complaint numbers restart each year). */
export function istYear(d = new Date()): number {
  return Number(istDay(d).slice(0, 4));
}

// ---------- small input validators ----------
export const isStr = (v: unknown, min = 0, max = Infinity): v is string =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
export const isDeviceKey = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v);
export const COMPLAINT_NO = /^ACH-\d{4}-\d{4,6}$/;

/** Bilingual text from the client: { hi, en? }, trimmed, with length limits. */
export function i18nInput(v: unknown, max: number, required = true): { hi: string; en?: string } | null {
  if (v == null || (typeof v === 'object' && !(v as { hi?: unknown }).hi)) {
    if (required) fail('invalid-argument', 'invalid-input');
    return null;
  }
  const o = v as { hi?: unknown; en?: unknown };
  if (!isStr(o.hi, 1, max)) fail('invalid-argument', 'invalid-input');
  const out: { hi: string; en?: string } = { hi: (o.hi as string).trim() };
  if (o.en != null && o.en !== '') {
    if (!isStr(o.en, 1, max)) fail('invalid-argument', 'invalid-input');
    out.en = (o.en as string).trim();
  }
  return out;
}

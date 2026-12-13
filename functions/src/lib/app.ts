import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, type CallableOptions } from 'firebase-functions/v2/https';

if (getApps().length === 0) initializeApp();

export const db = getFirestore();

/** True when running in the Firebase emulator suite. */
export const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

/** Options shared by every callable (docs/05-api.md). App Check is enforced outside the emulator. */
export const callableOptions: CallableOptions = {
  region: 'asia-south1',
  enforceAppCheck: !isEmulator,
  maxInstances: 5,
};

/** Throw an HttpsError carrying a `reason` the app maps to a Hindi message. */
export function fail(code: ConstructorParameters<typeof HttpsError>[0], reason: string, message = reason): never {
  throw new HttpsError(code, message, { reason });
}

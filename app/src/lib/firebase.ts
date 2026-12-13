// Firebase setup. Locally the app talks to the emulator suite (demo project, no account needed).
import { initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const env = import.meta.env;

export const useEmulators = env.VITE_USE_EMULATORS !== 'false' && (env.DEV || env.VITE_USE_EMULATORS === 'true');

const bucket = env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-achrol-panchayat.appspot.com';

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-achrol-panchayat.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-achrol-panchayat',
  storageBucket: bucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000',
});

// Offline cache: once loaded, notices, schemes and contacts open without internet.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export const functions = getFunctions(app, 'asia-south1');

if (useEmulators) {
  // Same host the page was opened from, so a phone on the same Wi-Fi also works.
  const host = location.hostname;
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
}

/**
 * URL of a file under public/ in Storage. Those paths are world-readable by the
 * storage rules, so no download token or Storage SDK is needed. Uploads use a
 * new file name each time, so a URL never changes content and can be cached.
 */
export function publicFileUrl(path: string): string {
  const base = useEmulators
    ? `http://${location.hostname}:9199`
    : 'https://firebasestorage.googleapis.com';
  return `${base}/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`;
}

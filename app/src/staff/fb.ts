// Firebase Auth and Storage, used only by the staff panel (villagers never sign in or upload),
// so they live in the staff chunk and stay out of the villager bundle.
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectStorageEmulator, getBlob, getStorage, ref, uploadBytes } from 'firebase/storage';
import { app, useEmulators } from '../lib/firebase';

export const auth = getAuth(app);
export const storage = getStorage(app);

if (useEmulators) {
  connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
  connectStorageEmulator(storage, location.hostname, 9199);
}

/** Uploads a file and returns its path. */
export async function upload(path: string, blob: Blob, contentType = blob.type): Promise<string> {
  await uploadBytes(ref(storage, path), blob, { contentType, cacheControl: 'public, max-age=31536000' });
  return path;
}

const blobUrls = new Map<string, Promise<string>>();
/**
 * An object URL for a private file (complaint photos), fetched with the signed-in member's
 * token so the storage rules apply. Cached for the session.
 */
export function privateFileUrl(path: string): Promise<string> {
  let p = blobUrls.get(path);
  if (!p) {
    p = getBlob(ref(storage, path)).then((b) => URL.createObjectURL(b));
    p.catch(() => blobUrls.delete(path));
    blobUrls.set(path, p);
  }
  return p;
}

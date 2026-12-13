// "A staff member is signed in on this device": a hint the staff panel writes on sign-in and clears
// on sign-out, so the villager pages can offer "Staff panel" instead of "Staff login" without loading
// Firebase Auth. It grants nothing: the panel checks the real session and the rules check every read.
import { useEffect, useState } from 'react';

export interface StaffHint { uid: string; name: string }
const KEY = 'achrol.staff';
const EVENT = 'achrol-staff-hint';

export function getStaffHint(): StaffHint | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as StaffHint | null;
    return v && typeof v.uid === 'string' && typeof v.name === 'string' ? v : null;
  } catch {
    return null;
  }
}

export function setStaffHint(h: StaffHint | null) {
  const before = localStorage.getItem(KEY);
  const after = h ? JSON.stringify({ uid: h.uid, name: h.name }) : null;
  if (before === after) return;
  if (after) localStorage.setItem(KEY, after);
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

/** The hint, kept up to date across tabs (storage event) and within this tab. */
export function useStaffHint(): StaffHint | null {
  const [hint, setHint] = useState(getStaffHint);
  useEffect(() => {
    const update = () => setHint(getStaffHint());
    const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) update(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener(EVENT, update);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(EVENT, update);
    };
  }, []);
  return hint;
}

// State carried across the three complaint steps. Kept in sessionStorage: it survives a reload,
// but not closing the tab, and never leaves the phone.
export interface Flow {
  phone: string;              // 10 digits
  anonymous: boolean;
  sentAt?: number;            // when the last code was sent (ms)
  resendAfterSec?: number;
  testMode?: boolean;
  ticket?: string | null;     // after the code; null = filing without a code
  ticketExp?: number;
}
const KEY = 'achrol.complaint';

export function getFlow(): Flow | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Flow | null;
  } catch {
    return null;
  }
}
export function setFlow(f: Flow | null) {
  if (f) sessionStorage.setItem(KEY, JSON.stringify(f));
  else sessionStorage.removeItem(KEY);
}

/** This phone's last complaint, for the receipt and the "already filed" screen. Name and number
 *  are kept only for named complaints (they are the filer's own, on their own phone). */
export interface Filed {
  number: string; category: string; ward: number; landmark: string; photos: number; at: number;
  sessionId: string | null; anonymous: boolean; verified: boolean; name: string | null; phone: string | null;
}
const LAST = 'achrol.lastComplaint';
export function getLastFiled(): Filed | null {
  try {
    return JSON.parse(localStorage.getItem(LAST) ?? 'null') as Filed | null;
  } catch {
    return null;
  }
}
export const setLastFiled = (f: Filed) => localStorage.setItem(LAST, JSON.stringify(f));

/** "9000000012" from anything the user typed; null when it isn't an Indian mobile number. */
export function cleanPhone(input: string): string | null {
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(input.replace(/[\s()-]/g, ''));
  return m ? m[1] : null;
}
export const phoneSpaced = (p: string) => `${p.slice(0, 5)} ${p.slice(5)}`;

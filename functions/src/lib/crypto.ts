import { createHmac, timingSafeEqual } from 'node:crypto';
import { PHONE_HMAC_KEY, TICKET_KEY } from './params.js';

export function hmac(key: string, data: string): string {
  if (!key) throw new Error('Missing secret: set it in functions/.secret.local (emulator) or Secret Manager');
  return createHmac('sha256', key).update(data).digest('base64url');
}

export function sameString(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Indian mobile numbers only: 10 digits starting 6–9, with or without +91 / 0. Returns E.164 or null. */
export function normalisePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(input.replace(/[\s()-]/g, ''));
  return m ? `+91${m[1]}` : null;
}

/** Stable key for a phone number; the number itself is never stored with a complaint session. */
export const phoneKeyOf = (phone: string) => hmac(PHONE_HMAC_KEY.value(), phone);

/**
 * Lets a villager check a complaint's status with its number and the last 4 digits of the mobile
 * it was filed from. Stored on the complaint; reveals nothing about the number (keyed hash).
 */
export const statusKeyOf = (number: string, last4: string) => hmac(PHONE_HMAC_KEY.value(), `status|${number}|${last4}`);

// ---------- filing ticket: base64url(payload).HMAC ----------
export interface Ticket { pk: string; s: string; exp: number }

export function signTicket(t: Ticket): string {
  const body = Buffer.from(JSON.stringify(t)).toString('base64url');
  return `${body}.${hmac(TICKET_KEY.value(), body)}`;
}

export function readTicket(token: unknown): Ticket | null {
  if (typeof token !== 'string' || token.length > 600) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !sameString(sig, hmac(TICKET_KEY.value(), body))) return null;
  try {
    const t = JSON.parse(Buffer.from(body, 'base64url').toString()) as Ticket;
    if (typeof t.pk !== 'string' || typeof t.s !== 'string' || typeof t.exp !== 'number') return null;
    return t.exp > Date.now() ? t : null;
  } catch {
    return null;
  }
}

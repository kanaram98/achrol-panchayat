// Small helpers shared by the staff forms.
import { Timestamp } from 'firebase/firestore';
import type { I18n } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-13T17:00" for a datetime-local input, in the phone's time zone. */
export function localInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** "2026-12-13" for a date input. */
export const dateInput = (d: Date) => localInput(d).slice(0, 10);

export const tsInput = (ts: Timestamp | null | undefined) => (ts ? localInput(ts.toDate()) : '');
export const tsDateInput = (ts: Timestamp | null | undefined) => (ts ? dateInput(ts.toDate()) : '');

/** A datetime-local / date input value as a Timestamp; empty → null. */
export function inputTs(v: string): Timestamp | null {
  if (!v) return null;
  const d = new Date(v.length === 10 ? `${v}T00:00` : v);
  return Number.isNaN(d.getTime()) ? null : Timestamp.fromDate(d);
}

/** Bilingual text from two inputs; English is left out when empty. */
export function i18n(hi: string, en = ''): I18n {
  const h = hi.trim();
  const e = en.trim();
  return e ? { hi: h, en: e } : { hi: h };
}
/** Same, but null when the Hindi text is empty. */
export const i18nOrNull = (hi: string, en = ''): I18n | null => (hi.trim() ? i18n(hi, en) : null);

/** A file name that is safe in a storage path. */
export function safeName(name: string): string {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return base || 'file';
}

export const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

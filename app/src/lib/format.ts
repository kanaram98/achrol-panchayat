// Date, time, money and phone formatting in Hindi and English.
import type { Timestamp } from 'firebase/firestore';
import type { TFunction } from 'i18next';
import type { Lang } from './i18n';

type TS = Timestamp | Date | null | undefined;
const toDate = (v: TS): Date | null => (!v ? null : v instanceof Date ? v : v.toDate());
const locale = (lang: Lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');

function dayDiff(d: Date, now = new Date()): number {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / 86_400_000);
}

/** "10 दिसं" / "10 Dec" */
export function shortDate(v: TS, lang: Lang): string {
  const d = toDate(v);
  return d ? new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'short' }).format(d) : '';
}

/** "15 दिसंबर 2026" / "15 December 2026" */
export function longDate(v: TS, lang: Lang, withWeekday = false): string {
  const d = toDate(v);
  if (!d) return '';
  return new Intl.DateTimeFormat(locale(lang), {
    day: 'numeric', month: 'long', year: 'numeric', ...(withWeekday ? { weekday: 'long' } : {}),
  }).format(d);
}

export function weekday(v: TS, lang: Lang): string {
  const d = toDate(v);
  return d ? new Intl.DateTimeFormat(locale(lang), { weekday: 'long' }).format(d) : '';
}

export function monthShort(v: TS, lang: Lang): string {
  const d = toDate(v);
  return d ? new Intl.DateTimeFormat(locale(lang), { month: 'short' }).format(d) : '';
}

/** Hindi: "सुबह 10 बजे", "शाम 5:30 बजे". English: "10 AM", "5:30 PM". */
export function timeOfDay(v: TS, lang: Lang): string {
  const d = toDate(v);
  if (!d) return '';
  const h = d.getHours();
  const m = d.getMinutes();
  if (lang === 'en') {
    return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
  }
  const part = h >= 4 && h < 12 ? 'सुबह' : h >= 12 && h < 16 ? 'दोपहर' : h >= 16 && h < 20 ? 'शाम' : 'रात';
  return `${part} ${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} बजे`;
}

/** "आज" / "कल" / "10 दिसं", with optional time: "आज, सुबह 9:30 बजे". */
export function relDay(v: TS, lang: Lang, t: TFunction, withTime = false): string {
  const d = toDate(v);
  if (!d) return '';
  const diff = dayDiff(d);
  const day = diff === 0 ? t('time.today') : diff === -1 ? t('time.yesterday') : diff === 1 ? t('time.tomorrow') : shortDate(d, lang);
  return withTime ? `${day}, ${timeOfDay(d, lang)}` : day;
}

export function isWithinDays(v: TS, days: number): boolean {
  const d = toDate(v);
  return !!d && -dayDiff(d) < days;
}

export function isFuture(v: TS): boolean {
  const d = toDate(v);
  return !!d && d.getTime() > Date.now();
}

/** ₹8.50 लाख / ₹8.50 lakh for ≥ 1 lakh, else ₹12,000. */
export function money(amount: number, lang: Lang): string {
  if (amount >= 100_000) {
    const lakh = amount / 100_000;
    return `₹${lakh.toFixed(lakh >= 10 ? 1 : 2)} ${lang === 'hi' ? 'लाख' : 'lakh'}`;
  }
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`;
}

export function lakhNumber(amount: number): string {
  return (amount / 100_000).toFixed(1);
}

export function num(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n);
}

/** "+919000000101" → "+91 90000 00101" */
export function phoneDisplay(phone: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const waHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

/** Ward list label: [] → "सभी वार्ड", [3,4,5,6] → "वार्ड 3–6", [7,9,10] → "वार्ड 7, 9, 10". */
export function wardsLabel(wards: number[], t: TFunction): string {
  if (!wards.length) return t('common.allWards');
  const s = [...wards].sort((a, b) => a - b);
  const consecutive = s.length > 2 && s.every((w, i) => i === 0 || w === s[i - 1] + 1);
  return t('common.ward', { n: consecutive ? `${s[0]}–${s[s.length - 1]}` : s.join(', ') });
}

/** Indian financial year (April–March) for a date, e.g. "2026-27". */
export function currentFY(now = new Date()): string {
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** The current and previous financial years, newest first. */
export function recentFYs(count = 3, now = new Date()): string[] {
  const start = Number(currentFY(now).slice(0, 4));
  return Array.from({ length: count }, (_, i) => `${start - i}-${String((start - i + 1) % 100).padStart(2, '0')}`);
}

/** Is the panchayat office open right now? */
export function officeOpenNow(office: { openDays: number[]; openFrom: string; openTo: string }, now = new Date()): boolean {
  if (!office.openDays.includes(now.getDay())) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  const [fh, fm] = office.openFrom.split(':').map(Number);
  const [th, tm] = office.openTo.split(':').map(Number);
  return mins >= fh * 60 + fm && mins < th * 60 + tm;
}

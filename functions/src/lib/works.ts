// Works and budget: input checks, stages, the villager timeline and budget counters
// (docs/03-database-schema.md#worksid, #budgetsfy). Pure functions, no Firestore here.
import { COMPLAINT_NO, isStr } from './app.js';

export const FUNDS = ['fc15', 'mgnrega', 'sfc', 'mla', 'mp', 'own', 'other'] as const;
export const KINDS = ['road', 'water', 'drain', 'building', 'light', 'pond', 'other'] as const;
export const STAGES = ['proposal', 'sanctioned', 'order', 'ongoing', 'done', 'paid'] as const;
export const HEADS = ['honorarium', 'electricity', 'repairs', 'office'] as const;

export type Fund = typeof FUNDS[number];
export type Kind = typeof KINDS[number];
export type Stage = typeof STAGES[number];
export type Head = typeof HEADS[number];
export type Status = 'planned' | 'ongoing' | 'completed';
interface I18n { hi: string; en?: string }

export const FUND_TEXT: Record<Fund, I18n> = {
  fc15: { hi: '15वां वित्त आयोग', en: '15th Finance Commission' },
  mgnrega: { hi: 'मनरेगा', en: 'MGNREGA' },
  sfc: { hi: 'राज्य वित्त आयोग', en: 'State Finance Commission' },
  mla: { hi: 'विधायक निधि', en: 'MLA fund' },
  mp: { hi: 'सांसद निधि', en: 'MP fund' },
  own: { hi: 'पंचायत की अपनी आय', en: 'Panchayat’s own income' },
  other: { hi: 'अन्य', en: 'Other' },
};
export const HEAD_HI: Record<Head, string> = { honorarium: 'मानदेय', electricity: 'बिजली बिल', repairs: 'मरम्मत', office: 'कार्यालय व अन्य' };
const STAGE_HI: Record<Stage, string> = { proposal: 'प्रस्ताव', sanctioned: 'स्वीकृत', order: 'कार्यादेश', ongoing: 'काम चालू', done: 'पूर्ण', paid: 'अंतिम भुगतान' };

/** What villagers' filters use: proposal, sanction and work order count as "planned". */
export const statusOf = (s: Stage): Status => (s === 'ongoing' ? 'ongoing' : s === 'done' || s === 'paid' ? 'completed' : 'planned');
const MAX_AMOUNT = 100_000_000; // ₹10 crore

/** What the work form sends. Dates are ms since 1970 or null. */
export interface WorkInput {
  fy: string; title: I18n; description: I18n | null; wards: number[]; kind: Kind; fund: Fund;
  sanctionedAmount: number; sanctionNo: string | null; sanctionDate: number | null; agency: string | null; place: string | null;
  stage: Stage; progress: number; startDate: number | null; endDate: number | null;
  contractor: string | null; supervisor: string | null; complaints: string[];
  photos: { before: string[]; after: string[] }; visible: boolean;
  note: string | null; // a line for the villagers' timeline; not stored on its own
}

export interface Payment { id: string; at: number; label: string; to: string | null; amount: number; by: string }
export interface LogEntry { at: number; by: string; text: string }
export interface TimelineEntry { at: number; text: I18n }

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const text = (v: unknown, max: number): string | null | undefined => {
  if (v == null || v === '') return null;
  if (typeof v !== 'string' || v.length > max) return undefined;
  return v.trim() || null;
};
const i18n = (v: unknown, max: number, required: boolean): I18n | null | undefined => {
  if (v == null) return required ? undefined : null;
  const o = v as Record<string, unknown>;
  if (typeof o !== 'object' || !isStr(o.hi, 0, max) || (o.en != null && !isStr(o.en, 0, max))) return undefined;
  const hi = (o.hi as string).trim();
  const en = typeof o.en === 'string' ? o.en.trim() : '';
  if (!hi) return required ? undefined : null;
  return en ? { hi, en } : { hi };
};
const day = (v: unknown): number | null | undefined => (v == null ? null : typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 4_102_444_800_000 ? v : undefined);
export const isAmount = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= MAX_AMOUNT;
export const isFY = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-\d\d$/.test(v) && Number(v.slice(5)) === (Number(v.slice(2, 4)) + 1) % 100;

/** Checks and tidies the work form. null = something is wrong. */
export function cleanWork(raw: unknown, wardCount: number, id: string): WorkInput | null {
  const d = (raw ?? {}) as Record<string, unknown>;
  const title = i18n(d.title, 120, true);
  const description = i18n(d.description, 1000, false);
  const sanctionNo = text(d.sanctionNo, 40);
  const agency = text(d.agency, 80);
  const place = text(d.place, 160);
  const contractor = text(d.contractor, 80);
  const supervisor = text(d.supervisor, 80);
  const note = text(d.note, 200);
  const sanctionDate = day(d.sanctionDate);
  const startDate = day(d.startDate);
  const endDate = day(d.endDate);
  if (!isFY(d.fy) || !title || description === undefined || !oneOf(KINDS, d.kind) || !oneOf(FUNDS, d.fund) || !oneOf(STAGES, d.stage)) return null;
  if ([sanctionNo, agency, place, contractor, supervisor, note, sanctionDate, startDate, endDate].some((x) => x === undefined)) return null;
  if (!isAmount(d.sanctionedAmount) || typeof d.progress !== 'number' || !Number.isInteger(d.progress) || d.progress < 0 || d.progress > 100) return null;
  if (typeof d.visible !== 'boolean') return null;
  const wards = d.wards;
  if (!Array.isArray(wards) || wards.length > wardCount || wards.some((w) => !Number.isInteger(w) || w < 1 || w > wardCount)) return null;
  const complaints = d.complaints ?? [];
  if (!Array.isArray(complaints) || complaints.length > 5 || complaints.some((c) => typeof c !== 'string' || !COMPLAINT_NO.test(c))) return null;
  const ph = (d.photos ?? {}) as Record<string, unknown>;
  const photoList = (v: unknown) => (Array.isArray(v) && v.length <= 12 && v.every((p) => typeof p === 'string' && p.startsWith(`public/works/${id}/`) && /^[\w./-]+$/.test(p) && !p.includes('..')) ? v as string[] : null);
  const before = photoList(ph.before ?? []);
  const after = photoList(ph.after ?? []);
  if (!before || !after) return null;
  const stage = d.stage as Stage;
  return {
    fy: d.fy as string, title, description: description ?? null, wards: [...new Set(wards as number[])].sort((a, b) => a - b),
    kind: d.kind as Kind, fund: d.fund as Fund, sanctionedAmount: d.sanctionedAmount as number,
    sanctionNo: sanctionNo ?? null, sanctionDate: sanctionDate ?? null, agency: agency ?? null, place: place ?? null,
    stage, progress: stage === 'done' || stage === 'paid' ? 100 : d.progress as number,
    startDate: startDate ?? null, endDate: endDate ?? null, contractor: contractor ?? null, supervisor: supervisor ?? null,
    complaints: [...new Set(complaints as string[])], photos: { before, after }, visible: d.visible, note: note ?? null,
  };
}

/** Each stage gets the day it was reached; going back clears the later ones. */
export function stageDates(old: Partial<Record<Stage, number>> | null, input: WorkInput, now: number): Partial<Record<Stage, number>> {
  const at = STAGES.indexOf(input.stage);
  const out: Partial<Record<Stage, number>> = {};
  STAGES.forEach((s, i) => {
    if (i > at) return;
    const given = s === 'sanctioned' ? input.sanctionDate : s === 'ongoing' && input.startDate && input.startDate <= now ? input.startDate : null;
    out[s] = given ?? old?.[s] ?? now;
  });
  return out;
}

const lakh = (n: number) => `₹${(n / 100000).toFixed(2)} लाख`;
const lakhEn = (n: number) => `₹${(n / 100000).toFixed(2)} lakh`;

/** New lines for the villagers' "what has happened" list. */
export function timelineOf(old: { stage: Stage; progress: number } | null, input: WorkInput, now: number): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  const from = old ? STAGES.indexOf(old.stage) : -1;
  const to = STAGES.indexOf(input.stage);
  const said: Record<Stage, I18n> = {
    proposal: { hi: 'ग्राम सभा में प्रस्ताव पास', en: 'Proposal passed in the Gram Sabha' },
    sanctioned: { hi: `${lakh(input.sanctionedAmount)} स्वीकृत`, en: `${lakhEn(input.sanctionedAmount)} sanctioned` },
    order: { hi: 'कार्यादेश जारी', en: 'Work order issued' },
    ongoing: { hi: 'काम शुरू हुआ', en: 'Work started' },
    done: { hi: 'काम पूरा हुआ', en: 'Work completed' },
    paid: { hi: 'अंतिम भुगतान हुआ', en: 'Final payment made' },
  };
  for (let i = from + 1; i <= to; i++) out.push({ at: now, text: said[STAGES[i]] });
  const note = input.note ? ` — ${input.note}` : '';
  if (old && input.stage === 'ongoing' && old.stage === 'ongoing' && input.progress !== old.progress) {
    out.push({ at: now, text: { hi: `${input.progress}% काम पूरा${note}`, en: `${input.progress}% done${note}` } });
  } else if (input.note) {
    out.push({ at: now, text: { hi: input.note, en: input.note } });
  }
  return out;
}

/** What changed, for the staff log and the activity log. */
export function workChangeText(old: (WorkInput & { stage: Stage }) | null, b: WorkInput): string {
  if (!old) return `जोड़ा — ${lakh(b.sanctionedAmount)}, ${STAGE_HI[b.stage]}`;
  const out: string[] = [];
  if (JSON.stringify(old.title) !== JSON.stringify(b.title)) out.push('नाम');
  if (JSON.stringify(old.description) !== JSON.stringify(b.description)) out.push('विवरण');
  if (old.wards.join() !== b.wards.join()) out.push('वार्ड');
  if (old.fund !== b.fund || old.fy !== b.fy) out.push(`फंड ${FUND_TEXT[b.fund].hi} ${b.fy}`);
  if (old.sanctionedAmount !== b.sanctionedAmount) out.push(`स्वीकृत ${lakh(old.sanctionedAmount)} → ${lakh(b.sanctionedAmount)}`);
  if (old.stage !== b.stage) out.push(`चरण ${STAGE_HI[old.stage]} → ${STAGE_HI[b.stage]}`);
  if (old.progress !== b.progress) out.push(`प्रगति ${old.progress}% → ${b.progress}%`);
  if (old.photos.before.length + old.photos.after.length !== b.photos.before.length + b.photos.after.length) out.push('फोटो');
  if (old.visible !== b.visible) out.push(b.visible ? 'ग्रामवासियों को दिखाया' : 'ग्रामवासियों से छिपाया');
  if (old.contractor !== b.contractor || old.supervisor !== b.supervisor || old.sanctionNo !== b.sanctionNo || old.agency !== b.agency || old.place !== b.place) out.push('जानकारी');
  if (old.startDate !== b.startDate || old.endDate !== b.endDate) out.push('तारीख़ें');
  if (old.complaints.join() !== b.complaints.join()) out.push('जुड़ी शिकायतें');
  if (old.kind !== b.kind) out.push('प्रकार');
  return out.length ? `बदला: ${out.join(', ')}` : 'सेव किया (कोई बदलाव नहीं)';
}

export const paymentText = (p: Pick<Payment, 'label' | 'amount'>) => `किस्त ${lakh(p.amount)} — ${p.label}`;
export const lakhText = lakh;

/** One payment or expense entry. */
export function cleanPayment(raw: unknown): Omit<Payment, 'id' | 'by'> | null {
  const d = (raw ?? {}) as Record<string, unknown>;
  const label = text(d.label, 80);
  const to = text(d.to, 80);
  const at = day(d.at);
  if (!label || to === undefined || !at || !isAmount(d.amount, 1)) return null;
  return { at, label, to: to ?? null, amount: d.amount };
}

export interface Receipt { id: string; at: number; fund: Fund; amount: number; note: string | null; by: string }
export interface Expense { id: string; at: number; fund: Fund; head: Head; payee: string | null; amount: number; note: string | null; by: string }

export function cleanEntry(kind: 'receipt' | 'expense', raw: unknown): Omit<Receipt, 'id' | 'by'> | Omit<Expense, 'id' | 'by'> | null {
  const d = (raw ?? {}) as Record<string, unknown>;
  const at = day(d.at);
  const note = text(d.note, 120);
  if (!at || note === undefined || !oneOf(FUNDS, d.fund) || !isAmount(d.amount, 1)) return null;
  if (kind === 'receipt') return { at, fund: d.fund, amount: d.amount, note: note ?? null };
  const payee = text(d.payee, 80);
  if (!oneOf(HEADS, d.head) || payee === undefined) return null;
  return { at, fund: d.fund, head: d.head, payee: payee ?? null, amount: d.amount, note: note ?? null };
}

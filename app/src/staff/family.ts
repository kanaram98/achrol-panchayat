// Village register on the staff side (docs/03-database-schema.md#familiesid): types that mirror
// functions/src/lib/family.ts, Hindi/English labels and the live queries.
import { useMemo } from 'react';
import { collection, doc, query, where, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useDocData, useQueryData } from '../lib/data';
import type { LFn } from './l';

export type Ration = 'aay' | 'bpl' | 'sbpl' | 'nfsa' | 'apl' | 'none';
export type Yna = 'yes' | 'no' | 'applied';
export type House = 'pakka' | 'kutcha' | 'pmay';
export type Pension = 'none' | 'old' | 'widow' | 'disabled';
export type Follow = 'none' | 'applied' | 'sanctioned';
export type Sex = 'm' | 'f' | 'o';
export type Facility = 'toilet' | 'tap' | 'lpg' | 'power';
export type GapKey = 'pension.old' | 'pension.widow' | 'pension.disabled' | 'card' | 'house' | 'jobcard' | Facility;

export const RATIONS: Ration[] = ['aay', 'bpl', 'sbpl', 'nfsa', 'apl', 'none'];
export const POOR: Ration[] = ['aay', 'bpl', 'sbpl'];
export const FACILITIES: Facility[] = ['toilet', 'tap', 'lpg', 'power'];

export interface Person {
  id: string; name: string; rel: string; sex: Sex; age: number; aadhaar4: string | null;
  widow: boolean; disabled: boolean; pension: Pension; follow: Follow; note: string | null;
}

export interface FamilyInput {
  ward: number; house: string; mohalla: string | null; head: string; phone: string | null; janAadhaar4: string | null;
  ration: Ration; rationLast4: string | null; jobCard: Yna; jobDays: number | null; houseType: House;
  houseFollow: Follow; cardFollow: Follow; toilet: Yna; tap: Yna; lpg: Yna; power: Yna; members: Person[]; consent: boolean;
}

export interface GapPerson { pid: string; name: string; age: number; kind: GapKey; follow: Follow }
interface Stamp { uid: string; name: string }

export interface Family {
  id: string; ward: number; house: string; houseKey: string; mohalla: string | null; head: string;
  size: number; male: number; female: number; ration: Ration; jobCard: Yna; jobDays: number | null; houseType: House;
  toilet: Yna; tap: Yna; lpg: Yna; power: Yna; gaps: GapKey[]; gapCount: number; gapPeople: GapPerson[];
  follow: Partial<Record<GapKey, Follow>>;
  updatedAt: Timestamp | null; updatedBy: Stamp | null; createdAt: Timestamp | null; createdBy: Stamp | null;
}

/** What getFamily returns (times as ms). */
export interface FamilyFull {
  id: string;
  summary: Omit<Family, 'id' | 'updatedAt' | 'createdAt'> & { updatedAt: number | null; createdAt: number | null; consent: { at: number | null; by: string } | null };
  detail: { phone: string | null; janAadhaar4: string | null; rationLast4: string | null; members: Person[] };
  history: { at: number; by: string; text: string }[];
}

export interface WardFacility { kind: string; count: number; bad: number; note: string | null }
export interface Ward {
  id: string;
  areas: string;
  records: { families: number; population: number };
  facilities: WardFacility[];
  updatedAt: Timestamp | null;
  updatedBy: string | null;
}

/** Village counts per ward (stats/village, kept by saveFamily). */
export interface WardStats {
  fam?: number; ppl?: number; male?: number; female?: number; job?: number; jobDays?: number; gapFam?: number;
  ration?: Partial<Record<Ration, number>>;
  house?: Partial<Record<House, number>>;
  has?: Partial<Record<Facility, number>>;
  gap?: Partial<Record<string, number>>;   // keys like "pension.old" are nested: gap.pension.old
}
export interface VillageStats { w?: Record<string, WardStats & { gap?: Record<string, unknown> }> }

export const useWards = () => useQueryData<Ward>(collection(db, 'wards'), []);
export const useWard = (n: string | undefined) => useDocData<Ward>(n ? doc(db, 'wards', n) : null, [n]);
export const useVillageStats = () => useDocData<VillageStats>(doc(db, 'stats/village'), []);

/** Families of one ward, or of every ward ("all"), sorted by house number. */
export function useFamilies(ward: number | 'all' | null) {
  const live = useQueryData<Family>(
    ward == null ? null : ward === 'all' ? collection(db, 'families') : query(collection(db, 'families'), where('ward', '==', ward)),
    [ward],
  );
  const data = useMemo(() => live.data.slice().sort((a, b) => a.ward - b.ward || a.houseKey.localeCompare(b.houseKey)), [live.data]);
  return { ...live, data };
}

/** A gap count from stats ("pension.old" is stored nested). */
export function gapOf(s: WardStats | undefined, key: GapKey): number {
  const g = s?.gap as Record<string, unknown> | undefined;
  if (!g) return 0;
  if (key.startsWith('pension.')) return Number((g.pension as Record<string, number> | undefined)?.[key.slice(8)] ?? 0);
  return Number(g[key] ?? 0);
}

/** Adds up every ward. */
export function villageTotal(stats: VillageStats | null | undefined): WardStats {
  const out: WardStats = { ration: {}, house: {}, has: {}, gap: {} };
  const add = (o: Record<string, unknown>, src: Record<string, unknown> | undefined) => {
    for (const [k, v] of Object.entries(src ?? {})) {
      if (typeof v === 'number') o[k] = ((o[k] as number) ?? 0) + v;
      else if (v && typeof v === 'object') add((o[k] ??= {}) as Record<string, unknown>, v as Record<string, unknown>);
    }
  };
  for (const w of Object.values(stats?.w ?? {})) add(out as Record<string, unknown>, w as Record<string, unknown>);
  return out;
}

// ---------- labels ----------
export function rationText(r: Ration, L: LFn): string {
  return { aay: L('अंत्योदय (AAY)', 'Antyodaya (AAY)'), bpl: 'BPL', sbpl: L('राज्य BPL', 'State BPL'), nfsa: 'NFSA', apl: 'APL', none: L('कार्ड नहीं', 'No card') }[r];
}
export const rationShort = (r: Ration, L: LFn) => (r === 'aay' ? 'AAY' : rationText(r, L));
export const rationTag = (r: Ration) => (r === 'none' ? 'red' : POOR.includes(r) ? 'gold' : r === 'nfsa' ? 'blue-tag' : 'grey');

export function facilityText(k: Facility, L: LFn): string {
  return { toilet: L('शौचालय', 'Toilet'), tap: L('नल कनेक्शन', 'Tap connection'), lpg: L('गैस (LPG)', 'Gas (LPG)'), power: L('बिजली', 'Electricity') }[k];
}
export function houseText(h: House, L: LFn): string {
  return { pakka: L('पक्का', 'Pucca'), kutcha: L('कच्चा', 'Kutcha'), pmay: L('PM आवास स्वीकृत', 'PM Awas sanctioned') }[h];
}
export function ynaText(v: Yna, L: LFn): string {
  return { yes: L('है', 'Yes'), no: L('नहीं', 'No'), applied: L('आवेदन किया', 'Applied') }[v];
}
export function pensionText(p: Pension, L: LFn): string {
  return { none: L('कोई नहीं', 'None'), old: L('वृद्धावस्था', 'Old age'), widow: L('विधवा', 'Widow'), disabled: L('दिव्यांग', 'Disability') }[p];
}
export function followText(f: Follow, L: LFn): string {
  return { none: L('अभी कुछ नहीं', 'Nothing yet'), applied: L('आवेदन करवाया', 'Applied'), sanctioned: L('स्वीकृत', 'Sanctioned') }[f];
}
export function gapText(k: GapKey, L: LFn): string {
  return {
    'pension.old': L('60+ उम्र, कोई पेंशन नहीं', 'Aged 60+, no pension'),
    'pension.widow': L('विधवा, कोई पेंशन नहीं', 'Widow, no pension'),
    'pension.disabled': L('दिव्यांग, कोई पेंशन नहीं', 'Disabled, no pension'),
    card: L('राशन कार्ड नहीं', 'No ration card'),
    house: L('कच्चा मकान, आवास स्वीकृत नहीं', 'Kutcha house, no PM Awas'),
    jobcard: L('BPL/AAY पर जॉब कार्ड नहीं', 'BPL/AAY without job card'),
    toilet: L('शौचालय नहीं', 'No toilet'),
    tap: L('नल कनेक्शन नहीं', 'No tap connection'),
    lpg: L('गैस कनेक्शन नहीं', 'No gas connection'),
    power: L('बिजली नहीं', 'No electricity'),
  }[k];
}
export function wardFacilityText(kind: string, L: LFn): string {
  return ({
    handpump: L('हैंडपंप', 'Hand pumps'), streetlight: L('स्ट्रीट लाइट', 'Street lights'), tank: L('पानी की टंकी', 'Water tank'),
    anganwadi: L('आंगनवाड़ी केंद्र', 'Anganwadi centre'), school: L('विद्यालय', 'School'),
  } as Record<string, string>)[kind] ?? L('अन्य', 'Other');
}
export const WARD_FACILITY_KINDS = ['handpump', 'streetlight', 'tank', 'anganwadi', 'school', 'other'];

/** "XXXX XXXX 4417" style, never more than the last 4. */
export const masked = (last4: string | null, groups = 2) => (last4 ? `${'XXXX '.repeat(groups)}${last4}` : '—');
export const maskPhone = (p: string | null) => (p ? `+91 ${p.slice(0, 5)} •••${p.slice(-2)}` : '—');
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

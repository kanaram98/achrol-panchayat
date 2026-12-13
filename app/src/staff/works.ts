// Works and budget on the staff side (docs/03-database-schema.md#worksid): labels, the private
// sub-docs (payments, contractor, budget entries) and live queries without the "visible" filter.
import { useMemo } from 'react';
import { collection, doc, query, where, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useDocData, useQueryData } from '../lib/data';
import { currentFY, recentFYs } from '../lib/format';
import type { BudgetHead, Fund, I18n, Work, WorkKind, WorkStage } from '../types';
import type { LFn } from './l';
import { STAGES } from '../lib/works';

export { FUNDS, KINDS, STAGES, HEADS, stageBadge, isLate, needsAfterPhoto, lakh2, lakh1, budgetTotals } from '../lib/works';

export interface Payment { id: string; at: number; label: string; to: string | null; amount: number; by: string }
export interface LogEntry { at: number; by: string; text: string }
export interface WorkPrivate { contractor: string | null; supervisor: string | null; complaints: string[]; payments: Payment[]; log: LogEntry[] }
export interface Receipt { id: string; at: number; fund: Fund; amount: number; note: string | null; by: string }
export interface Expense { id: string; at: number; fund: Fund; head: BudgetHead; payee: string | null; amount: number; note: string | null; by: string }
export interface Ledger { receipts: Receipt[]; expenses: Expense[]; log: LogEntry[] }

/** What the work form sends to saveWork (dates in ms). */
export interface WorkInput {
  fy: string; title: I18n; description: I18n | null; wards: number[]; kind: WorkKind; fund: Fund;
  sanctionedAmount: number; sanctionNo: string | null; sanctionDate: number | null; agency: string | null; place: string | null;
  stage: WorkStage; progress: number; startDate: number | null; endDate: number | null;
  contractor: string | null; supervisor: string | null; complaints: string[];
  photos: { before: string[]; after: string[] }; visible: boolean; note: string | null;
}

// ---------- labels ----------
export function fundText(f: Fund, L: LFn): string {
  return {
    fc15: L('15वां वित्त आयोग', '15th Finance Commission'), mgnrega: L('मनरेगा', 'MGNREGA'), sfc: L('राज्य वित्त आयोग', 'State Finance Commission'),
    mla: L('विधायक निधि', 'MLA fund'), mp: L('सांसद निधि', 'MP fund'), own: L('पंचायत की अपनी आय', 'Panchayat’s own income'), other: L('अन्य', 'Other'),
  }[f];
}
/** Short form for tables. */
export function fundShort(f: Fund, L: LFn): string {
  return { fc15: L('15वां वित्त', '15th FC'), mgnrega: L('मनरेगा', 'MGNREGA'), sfc: L('राज्य वित्त', 'State FC'), mla: L('विधायक निधि', 'MLA fund'),
    mp: L('सांसद निधि', 'MP fund'), own: L('अपनी आय', 'Own income'), other: L('अन्य', 'Other') }[f];
}
export function fundNote(f: Fund, L: LFn): string | null {
  return ({ fc15: L('केंद्र सरकार', 'Central government'), sfc: L('राजस्थान सरकार', 'Government of Rajasthan'), mgnrega: L('मज़दूरी + सामग्री', 'wages + material') } as Partial<Record<Fund, string>>)[f] ?? null;
}
export function kindText(k: WorkKind, L: LFn): string {
  return { road: L('सड़क', 'Road'), water: L('पेयजल', 'Drinking water'), drain: L('नाली व स्वच्छता', 'Drains & sanitation'), building: L('भवन', 'Building'),
    light: L('बिजली / लाइट', 'Electricity / lights'), pond: L('तालाब / जल संरक्षण', 'Pond / water saving'), other: L('अन्य', 'Other') }[k];
}
export function stageText(s: WorkStage, L: LFn): string {
  return { proposal: L('प्रस्ताव', 'Proposal'), sanctioned: L('स्वीकृत', 'Sanctioned'), order: L('कार्यादेश', 'Work order'),
    ongoing: L('काम चालू', 'In progress'), done: L('पूर्ण', 'Completed'), paid: L('अंतिम भुगतान', 'Final payment') }[s];
}
export function headText(h: BudgetHead, L: LFn): string {
  return { honorarium: L('मानदेय (सफाई कर्मी आदि)', 'Honorarium (cleaning staff etc.)'), electricity: L('स्ट्रीट लाइट बिजली बिल', 'Street-light electricity bill'),
    repairs: L('मरम्मत', 'Repairs'), office: L('कार्यालय व अन्य', 'Office and other') }[h];
}
export function headShort(h: BudgetHead, L: LFn): string {
  return { honorarium: L('मानदेय', 'Honorarium'), electricity: L('बिजली बिल', 'Power bill'), repairs: L('मरम्मत', 'Repairs'), office: L('कार्यालय', 'Office') }[h];
}

export const fyChoices = () => {
  const next = Number(currentFY().slice(0, 4)) + 1;
  return [`${next}-${String((next + 1) % 100).padStart(2, '0')}`, ...recentFYs(4)];
};

// ---------- live data ----------
/** Every work of a year, hidden ones too (staff with works.manage / budget.manage). */
export function useAllWorks(fy: string) {
  const live = useQueryData<Work>(query(collection(db, 'works'), where('fy', '==', fy)), [fy]);
  const data = useMemo(() => live.data.slice().sort((a, b) =>
    STAGES.indexOf(a.stage) === STAGES.indexOf(b.stage) ? (b.startDate?.toMillis() ?? 0) - (a.startDate?.toMillis() ?? 0) : order(a.stage) - order(b.stage)), [live.data]);
  return { ...live, data };
}
const order = (s: WorkStage) => ['ongoing', 'order', 'sanctioned', 'proposal', 'done', 'paid'].indexOf(s);

export const useStaffWork = (id: string | undefined) => useDocData<Work>(id ? doc(db, 'works', id) : null, [id]);
export const useWorkPrivate = (id: string | undefined) => useDocData<WorkPrivate>(id ? doc(db, 'works', id, 'private', 'detail') : null, [id]);
export const useStaffBudget = (fy: string) => useDocData<import('../types').Budget>(doc(db, 'budgets', fy), [fy]);
export const useLedger = (fy: string, on = true) => useDocData<Ledger>(on ? doc(db, 'budgets', fy, 'private', 'ledger') : null, [fy, on]);

export type { Timestamp };

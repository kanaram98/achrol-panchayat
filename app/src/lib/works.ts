// Pure helpers for development works and the budget, shared by villager and staff pages
// (docs/03-database-schema.md#worksid).
import type { BudgetHead, Fund, Work, WorkKind, WorkStage } from '../types';

export const FUNDS: Fund[] = ['fc15', 'mgnrega', 'sfc', 'mla', 'mp', 'own', 'other'];
export const KINDS: WorkKind[] = ['road', 'water', 'drain', 'building', 'light', 'pond', 'other'];
export const STAGES: WorkStage[] = ['proposal', 'sanctioned', 'order', 'ongoing', 'done', 'paid'];
export const HEADS: BudgetHead[] = ['honorarium', 'electricity', 'repairs', 'office'];

/** Status badge class, as villagers see it. */
export const stageBadge = (s: WorkStage) => (s === 'ongoing' ? 'st-progress' : s === 'done' || s === 'paid' ? 'st-done' : 'st-pending');

/** An open work past its finish date. */
export const isLate = (w: Pick<Work, 'stage' | 'endDate'>, now = Date.now()) =>
  !['done', 'paid'].includes(w.stage) && !!w.endDate && w.endDate.toMillis() < now;
/** A finished work without an "after" photo. */
export const needsAfterPhoto = (w: Pick<Work, 'stage' | 'photos'>) => ['done', 'paid'].includes(w.stage) && !(w.photos?.after?.length);

/** ₹ in lakh with two decimals, no unit: 850000 → "8.50". */
export const lakh2 = (n: number) => (n / 100000).toFixed(2);
export const lakh1 = (n: number) => (n / 100000).toFixed(1);

/** Money per source and in total, from budgets/{fy}. */
export function budgetTotals(b: { src?: Partial<Record<Fund, { received?: number; spent?: number }>>; worksSpent?: number; otherSpent?: number } | null | undefined) {
  const rows = FUNDS.map((f) => ({ f, received: b?.src?.[f]?.received ?? 0, spent: b?.src?.[f]?.spent ?? 0 }))
    .filter((r) => r.received || r.spent);
  const received = rows.reduce((t, r) => t + r.received, 0);
  const spent = rows.reduce((t, r) => t + r.spent, 0);
  return { rows, received, spent, balance: received - spent, works: b?.worksSpent ?? 0, other: b?.otherSpent ?? 0 };
}

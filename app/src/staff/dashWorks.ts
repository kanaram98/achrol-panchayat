// Works & budget dashboard data (design/prototype/admin-dash-works.html): budget totals, spending
// per month (work payments, plus other spending for members with budget.manage) and the
// "needs attention" list, all from the works of the year, budgets/{fy} and its ledger.
import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { currentFY } from '../lib/format';
import { budgetTotals, isLate, KINDS, needsAfterPhoto } from '../lib/works';
import type { Fund, Work, WorkKind } from '../types';
import { useAllWorks, useLedger, useStaffBudget, type Payment, type WorkPrivate } from './works';

const DAY = 86_400_000;

/** Payments of the given works (their private details), read once per change of the list. */
function usePayments(ids: string[]) {
  const key = ids.slice().sort().join(',');
  const [state, setState] = useState<{ key: string; list: Payment[] } | null>(null);
  useEffect(() => {
    let live = true;
    const list = key ? key.split(',') : [];
    Promise.all(list.map((id) => getDoc(doc(db, 'works', id, 'private', 'detail'))))
      .then((snaps) => { if (live) setState({ key, list: snaps.flatMap((s) => (s.data() as WorkPrivate | undefined)?.payments ?? []) }); })
      .catch(() => { if (live) setState({ key, list: [] }); });
    return () => { live = false; };
  }, [key]);
  return state?.key === key ? state.list : null;
}

export type Alert =
  | { k: 'late'; w: Work; pct: number }
  | { k: 'lapse'; f: Fund; left: number }
  | { k: 'idle'; w: Work; days: number }
  | { k: 'photo'; works: Work[] };

/** The financial year's twelve months, April to March. */
export function fyMonths(fy: string) {
  const y = Number(fy.slice(0, 4));
  return Array.from({ length: 12 }, (_, i) => ({ start: new Date(y, 3 + i, 1).getTime(), end: new Date(y, 4 + i, 1).getTime() }));
}

export function useWorksDash(fy: string, withLedger: boolean, now = new Date()) {
  const works = useAllWorks(fy);
  const budget = useStaffBudget(fy);
  const ledger = useLedger(fy, withLedger);
  const ids = useMemo(() => works.data.filter((w) => (w.spentAmount ?? 0) > 0).map((w) => w.id), [works.data]);
  const payments = usePayments(ids);

  return useMemo(() => {
    const t = budgetTotals(budget.data);
    const current = fy === currentFY(now);
    // Months so far in the current year; all twelve for a past one.
    const all = fyMonths(fy);
    const months = current ? all.filter((m) => m.start <= now.getTime()) : all;
    const expenses = withLedger ? ledger.data?.expenses ?? [] : [];
    const monthly = months.map((m) => {
      const inM = (at: number) => at >= m.start && at < m.end;
      return {
        start: m.start,
        works: (payments ?? []).filter((p) => inM(p.at)).reduce((s, p) => s + p.amount, 0),
        other: expenses.filter((e) => inM(e.at)).reduce((s, e) => s + e.amount, 0),
      };
    });
    const byKind = KINDS.map((k: WorkKind) => ({ k, amount: works.data.filter((w) => w.kind === k).reduce((s, w) => s + (w.spentAmount ?? 0), 0) }))
      .filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);

    const count = (s: Work['status']) => works.data.filter((w) => w.status === s).length;
    const alerts: Alert[] = [];
    if (current) {
      for (const w of works.data.filter((x) => isLate(x, now.getTime()))) alerts.push({ k: 'late', w, pct: w.progress });
      // From 1 January, a source with more than a quarter of its money unspent may lapse in March.
      if (now.getMonth() <= 2) {
        for (const r of t.rows) if (r.received > 0 && (r.received - r.spent) / r.received > 0.25) alerts.push({ k: 'lapse', f: r.f, left: r.received - r.spent });
      }
      for (const w of works.data) {
        if (w.stage !== 'sanctioned' && w.stage !== 'order') continue;
        const since = w.stageDates?.sanctioned?.toMillis();
        const days = since ? Math.floor((now.getTime() - since) / DAY) : 0;
        if (days > 30) alerts.push({ k: 'idle', w, days });
      }
    }
    const noPhoto = works.data.filter(needsAfterPhoto);
    if (noPhoto.length) alerts.push({ k: 'photo', works: noPhoto });

    return {
      loading: (works.loading && !works.data.length) || (budget.loading && !budget.data),
      works: works.data, budget: budget.data, totals: t, current,
      done: count('completed'), ongoing: count('ongoing'), planned: count('planned'),
      monthly, monthlyReady: payments != null && (!withLedger || !ledger.loading),
      byKind, alerts,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [works.data, works.loading, budget.data, budget.loading, ledger.data, ledger.loading, payments, fy, withLedger]);
}

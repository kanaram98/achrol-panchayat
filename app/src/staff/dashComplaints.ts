// Complaints dashboard data (design/prototype/admin-dash-complaints.html). Everything comes from
// the complaintReport callable, so a member with reports.view counts anonymous complaints too
// without seeing them: rows carry no description, name, phone, photo or location.
import { useEffect, useMemo, useState } from 'react';
import { complaintReport, type ReportRow } from '../lib/callables';
import { currentFY } from '../lib/format';

export type Period = 'month' | '3m' | 'fy';
const DAY = 86_400_000;
const OPEN = ['new', 'assigned', 'in_progress'];

export interface Range { from: number; to: number; prevFrom: number; prevTo: number; months: { start: number; end: number }[] }

/** The period, the same span just before it, and the months the monthly chart shows. */
export function rangeOf(p: Period, now = new Date()): Range {
  const y = now.getFullYear();
  const m = now.getMonth();
  const to = now.getTime();
  const month = (k: number) => new Date(y, m + k, 1).getTime();
  const monthsFrom = (first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, i) => ({ start: month(first + i), end: month(first + i + 1) }));
  if (p === 'month') return { from: month(0), to, prevFrom: month(-1), prevTo: month(0), months: monthsFrom(-5, 0) };
  if (p === '3m') return { from: month(-2), to, prevFrom: month(-5), prevTo: month(-2), months: monthsFrom(-5, 0) };
  const fyStart = new Date(Number(currentFY(now).slice(0, 4)), 3, 1);
  const first = (fyStart.getFullYear() - y) * 12 + (3 - m);
  const lastYear = new Date(now); lastYear.setFullYear(y - 1);
  return {
    from: fyStart.getTime(), to,
    prevFrom: new Date(fyStart.getFullYear() - 1, 3, 1).getTime(), prevTo: lastYear.getTime(),
    months: monthsFrom(first, 0),
  };
}

export interface MemberRow { uid: string; name: string; assigned: number; resolved: number; avgDays: number | null; old: number }

export interface ComplaintDash {
  loading: boolean; error: boolean; range: Range;
  received: number; prevReceived: number;
  resolved: number; resolvedPct: number; prevResolvedPct: number | null;
  avgDays: number | null; prevAvgDays: number | null;
  old: ReportRow[];                 // still open, filed 7 or more calendar days ago, oldest first
  monthly: number[];                // complaints received per month of range.months
  byType: { c: ReportRow['category']; n: number }[];
  byWard: number[];                 // index = ward - 1
  byStatus: Record<ReportRow['status'], number>;
  members: MemberRow[];
}

const avg = (rows: ReportRow[]) => {
  const done = rows.filter((r) => r.resolvedAt != null);
  return done.length ? done.reduce((t, r) => t + (r.resolvedAt! - r.createdAt) / DAY, 0) / done.length : null;
};

export function useComplaintDash(p: Period): ComplaintDash {
  const range = useMemo(() => rangeOf(p), [p]);
  const [state, setState] = useState<{ rows: ReportRow[]; prev: ReportRow[] | null; open: ReportRow[]; loading: boolean; error: boolean }>(
    { rows: [], prev: null, open: [], loading: true, error: false });

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    // One call covers the chart months and the period; the earlier span needs a second call only
    // when it falls before that (the financial year against the year before).
    const from = Math.min(range.from, range.months[0].start);
    const calls = [complaintReport({ from, to: range.to + 1, open: true })];
    if (range.prevFrom < from) calls.push(complaintReport({ from: range.prevFrom, to: range.prevTo }));
    Promise.all(calls).then(([a, b]) => {
      if (!live) return;
      setState({ rows: a.rows, prev: b ? b.rows : null, open: a.open ?? [], loading: false, error: false });
    }).catch(() => { if (live) setState((s) => ({ ...s, loading: false, error: true })); });
    return () => { live = false; };
  }, [range]);

  return useMemo(() => {
    const now = Date.now();
    const inRange = (r: ReportRow, a: number, b: number) => r.createdAt >= a && r.createdAt < b;
    const cur = state.rows.filter((r) => inRange(r, range.from, range.to + 1));
    const prev = (state.prev ?? state.rows).filter((r) => inRange(r, range.prevFrom, range.prevTo));
    const resolved = cur.filter((r) => r.status === 'resolved').length;
    const prevResolved = prev.filter((r) => r.status === 'resolved').length;
    const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

    const types = new Map<ReportRow['category'], number>();
    for (const r of cur) types.set(r.category, (types.get(r.category) ?? 0) + 1);
    const byStatus = { new: 0, assigned: 0, in_progress: 0, resolved: 0, rejected: 0 } as ComplaintDash['byStatus'];
    for (const r of cur) byStatus[r.status] += 1;

    // Counted by calendar day: filed on 7 Dec is "7 days old" all of 14 Dec, whatever the hour.
    const cutoff = new Date(now); cutoff.setHours(0, 0, 0, 0); cutoff.setDate(cutoff.getDate() - 6);
    const old = state.open.filter((r) => OPEN.includes(r.status) && r.createdAt < cutoff.getTime());
    const people = new Map<string, MemberRow & { rows: ReportRow[] }>();
    for (const r of cur) {
      if (!r.assigneeUid) continue;
      const m = people.get(r.assigneeUid) ?? { uid: r.assigneeUid, name: r.assigneeName ?? '—', assigned: 0, resolved: 0, avgDays: null, old: 0, rows: [] };
      m.assigned += 1;
      if (r.status === 'resolved') m.resolved += 1;
      m.rows.push(r);
      people.set(r.assigneeUid, m);
    }
    for (const r of old) {
      if (!r.assigneeUid) continue;
      const m = people.get(r.assigneeUid) ?? { uid: r.assigneeUid, name: r.assigneeName ?? '—', assigned: 0, resolved: 0, avgDays: null, old: 0, rows: [] };
      m.old += 1;
      people.set(r.assigneeUid, m);
    }
    const members = [...people.values()].map(({ rows, ...m }) => ({ ...m, avgDays: avg(rows) }))
      .sort((a, b) => b.assigned - a.assigned || b.old - a.old || a.name.localeCompare(b.name, 'hi'));

    return {
      loading: state.loading, error: state.error, range,
      received: cur.length, prevReceived: prev.length,
      resolved, resolvedPct: pctOf(resolved, cur.length), prevResolvedPct: prev.length ? pctOf(prevResolved, prev.length) : null,
      avgDays: avg(cur), prevAvgDays: avg(prev),
      old,
      monthly: range.months.map((mo) => state.rows.filter((r) => inRange(r, mo.start, mo.end)).length),
      byType: [...types.entries()].map(([c, n]) => ({ c, n })).sort((a, b) => b.n - a.n),
      byWard: Array.from({ length: Math.max(11, ...cur.map((r) => r.ward)) }, (_, i) => cur.filter((r) => r.ward === i + 1).length),
      byStatus, members,
    };
  }, [state, range]);
}

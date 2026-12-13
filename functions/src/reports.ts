// Gram Sabha report data (docs/05-api.md#reports). Anonymous complaints are readable only by
// the Pradhan and their assignee, so a member with reports.view could not count them from the
// app. This returns every complaint in the period, but only the fields the report prints:
// no description, name, phone, photo or location.
import { Timestamp } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { callableOptions, db, fail } from './lib/app.js';
import { requirePerm } from './lib/guard.js';

const DAY = 86_400_000;
const MAX_DAYS = 400;   // a financial year and a bit
const MAX_ROWS = 5000;

export interface ReportRow {
  number: string;
  ward: number;
  category: string;
  status: string;
  createdAt: number;
  resolvedAt: number | null;
  rejectReason: string | null;
}

export const complaintReport = onCall<{ from: number; to: number }>(callableOptions, async (req) => {
  await requirePerm(req, 'reports.view');
  const { from, to } = req.data ?? {};
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || to - from > MAX_DAYS * DAY) fail('invalid-argument', 'invalid-input');
  const snap = await db.collection('complaints')
    .where('createdAt', '>=', Timestamp.fromMillis(from))
    .where('createdAt', '<', Timestamp.fromMillis(to))
    .orderBy('createdAt', 'asc')
    .limit(MAX_ROWS + 1)
    .get();
  const rows: ReportRow[] = snap.docs.slice(0, MAX_ROWS).map((d) => {
    const c = d.data();
    return {
      number: c.number,
      ward: c.ward,
      category: c.category,
      status: c.status,
      createdAt: (c.createdAt as Timestamp).toMillis(),
      resolvedAt: c.status === 'resolved' ? (c.resolution?.at as Timestamp | undefined)?.toMillis() ?? null : null,
      rejectReason: c.status === 'rejected' ? c.rejection?.reason ?? null : null,
    };
  });
  return { rows, truncated: snap.size > MAX_ROWS };
});

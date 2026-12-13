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
  anonymous: boolean;
  assigneeUid: string | null;
  assigneeName: string | null;
  createdAt: number;
  resolvedAt: number | null;
  rejectReason: string | null;
}

const OPEN = ['new', 'assigned', 'in_progress'];

function rowOf(c: FirebaseFirestore.DocumentData): ReportRow {
  return {
    number: c.number,
    ward: c.ward,
    category: c.category,
    status: c.status,
    anonymous: c.anonymous === true,
    assigneeUid: c.assigneeUid ?? null,
    assigneeName: c.assigneeName ?? null,
    createdAt: (c.createdAt as Timestamp).toMillis(),
    resolvedAt: c.status === 'resolved' ? (c.resolution?.at as Timestamp | undefined)?.toMillis() ?? null : null,
    rejectReason: c.status === 'rejected' ? c.rejection?.reason ?? null : null,
  };
}

/**
 * Complaints created in the period (reports and the complaints dashboard). With open: true it
 * also returns every complaint still open, whenever it was filed (the dashboard's 7+ days list).
 */
export const complaintReport = onCall<{ from: number; to: number; open?: boolean }>(callableOptions, async (req) => {
  await requirePerm(req, 'reports.view');
  const { from, to, open } = req.data ?? {};
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || to - from > MAX_DAYS * DAY) fail('invalid-argument', 'invalid-input');
  const [snap, openSnap] = await Promise.all([
    db.collection('complaints')
      .where('createdAt', '>=', Timestamp.fromMillis(from))
      .where('createdAt', '<', Timestamp.fromMillis(to))
      .orderBy('createdAt', 'asc')
      .limit(MAX_ROWS + 1)
      .get(),
    open === true ? db.collection('complaints').where('status', 'in', OPEN).limit(MAX_ROWS).get() : null,
  ]);
  const rows = snap.docs.slice(0, MAX_ROWS).map((d) => rowOf(d.data()));
  return {
    rows,
    truncated: snap.size > MAX_ROWS,
    ...(openSnap ? { open: openSnap.docs.map((d) => rowOf(d.data())).sort((a, b) => a.createdAt - b.createdAt) } : {}),
  };
});

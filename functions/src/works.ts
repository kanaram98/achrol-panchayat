// Works and budget (docs/05-api.md#works-and-budget). Perms works.manage / budget.manage; deleting
// a work, a payment or a budget entry is the Pradhan's alone. Every write goes through here so the
// budget counters in budgets/{fy} stay in step with work payments and the budget entries, and every
// change is logged. Villagers read works/{id} (when visible) and budgets/{fy}; payments with payee
// names, contractors and budget entries live in private sub-docs.
import { FieldValue, Timestamp, type DocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import { bucket, callableOptions, db, fail, isId, isStr } from './lib/app.js';
import { logActivity } from './lib/activity.js';
import { actorOf, requirePerm, requirePradhan, type Caller } from './lib/guard.js';
import { incrementsOf } from './families.js';
import {
  cleanEntry, cleanPayment, cleanWork, FUND_TEXT, HEAD_HI, isFY, lakhText, paymentText, stageDates, statusOf, timelineOf, workChangeText,
  type Expense, type Fund, type LogEntry, type Payment, type Receipt, type Stage, type TimelineEntry, type WorkInput,
} from './lib/works.js';

const LOG_MAX = 40;
const TIMELINE_MAX = 30;
const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : null);
const ts = (n: number | null) => (n == null ? null : Timestamp.fromMillis(n));
const newId = () => db.collection('_').doc().id;

interface WorkDoc {
  fy: string; title: { hi: string; en?: string }; description: { hi: string; en?: string } | null; wards: number[];
  kind: WorkInput['kind']; fund: Fund; sanctionedAmount: number; spentAmount: number; progress: number; stage: Stage;
  stageDates?: Partial<Record<Stage, Timestamp>>; sanctionNo: string | null; agency: string | null; place: string | null;
  startDate: Timestamp | null; endDate: Timestamp | null; photos: { before: string[]; after: string[] };
  timeline?: { at: Timestamp; text: { hi: string; en?: string } }[]; visible: boolean;
}
interface WorkPrivate { contractor: string | null; supervisor: string | null; complaints: string[]; payments: Payment[]; log: LogEntry[] }

const workRefs = (id: string) => {
  const ref = db.collection('works').doc(id);
  return { ref, priv: ref.collection('private').doc('detail') };
};
const budgetRefs = (fy: string) => {
  const ref = db.collection('budgets').doc(fy);
  return { ref, ledger: ref.collection('private').doc('ledger') };
};

/** Adds counter changes to budgets/{fy}, creating it (shown to villagers) the first time. */
function bumpBudget(tx: Transaction, snap: DocumentSnapshot, fy: string, delta: Record<string, number>, extra: Record<string, unknown> = {}) {
  const now = FieldValue.serverTimestamp();
  const base = snap.exists ? {} : { fy, visible: true, mgnregaPersonDays: null, createdAt: now };
  const inc = Object.fromEntries(Object.entries(delta).filter(([, n]) => n));
  tx.set(snap.ref, { ...base, ...incrementsOf(inc), ...extra, updatedAt: now }, { merge: true });
}

/** What the form showed last time, to say what changed. */
function inputOf(w: WorkDoc, p: WorkPrivate | undefined): WorkInput {
  return {
    fy: w.fy, title: w.title, description: w.description, wards: w.wards, kind: w.kind, fund: w.fund,
    sanctionedAmount: w.sanctionedAmount, sanctionNo: w.sanctionNo, sanctionDate: ms(w.stageDates?.sanctioned),
    agency: w.agency, place: w.place, stage: w.stage, progress: w.progress, startDate: ms(w.startDate), endDate: ms(w.endDate),
    contractor: p?.contractor ?? null, supervisor: p?.supervisor ?? null, complaints: p?.complaints ?? [],
    photos: w.photos ?? { before: [], after: [] }, visible: w.visible, note: null,
  };
}

const titleOf = (w: Pick<WorkDoc, 'title'>) => `कार्य "${w.title.hi}"`;
const logLine = (caller: Caller, text: string): LogEntry => ({ at: Date.now(), by: caller.m.name, text });

export const saveWork = onCall<{ id: string; create: boolean; work: unknown }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'works.manage');
  const { id, create } = req.data ?? ({} as { id: string; create: boolean });
  if (!isId(id) || typeof create !== 'boolean') fail('invalid-argument', 'invalid-input');
  const wardCount = ((await db.doc('settings/village').get()).get('wardCount') as number) ?? 11;
  const input = cleanWork(req.data?.work, wardCount, id);
  if (!input) fail('invalid-argument', 'invalid-input');
  const { ref, priv } = workRefs(id);

  await db.runTransaction(async (tx) => {
    const [old, oldPriv] = await Promise.all([tx.get(ref), tx.get(priv)]);
    if (create && old.exists) fail('already-exists', 'work-exists');
    if (!create && !old.exists) fail('not-found', 'not-found');
    const before = old.exists ? old.data() as WorkDoc : null;
    const beforePriv = oldPriv.exists ? oldPriv.data() as WorkPrivate : undefined;
    const spent = before?.spentAmount ?? 0;
    // Money already paid moves with the work when its year or fund changes.
    const moved = before && spent && (before.fy !== input.fy || before.fund !== input.fund);
    const [oldBudget, newBudget] = moved
      ? await Promise.all([tx.get(budgetRefs(before.fy).ref), tx.get(budgetRefs(input.fy).ref)])
      : [null, null];

    const now = Date.now();
    const dates = stageDates(before ? Object.fromEntries(Object.entries(before.stageDates ?? {}).map(([k, v]) => [k, ms(v)])) : null, input, now);
    let endDate = input.endDate;
    if ((input.stage === 'done' || input.stage === 'paid') && (!endDate || endDate > now)) endDate = dates.done ?? now;
    const added: TimelineEntry[] = timelineOf(before ? { stage: before.stage, progress: before.progress } : null, input, now);
    const timeline = [
      ...added.reverse().map((x) => ({ at: Timestamp.fromMillis(x.at), text: x.text })),
      ...(before?.timeline ?? []),
    ].slice(0, TIMELINE_MAX);
    const text = workChangeText(before ? inputOf(before, beforePriv) : null, input);
    const stamp = { updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid };

    tx.set(ref, {
      fy: input.fy, title: input.title, description: input.description, wards: input.wards, kind: input.kind,
      fund: input.fund, fundSource: FUND_TEXT[input.fund], sanctionedAmount: input.sanctionedAmount, spentAmount: spent,
      progress: input.progress, stage: input.stage, status: statusOf(input.stage),
      stageDates: Object.fromEntries(Object.entries(dates).map(([k, v]) => [k, ts(v as number)])),
      sanctionNo: input.sanctionNo, agency: input.agency, place: input.place,
      startDate: ts(input.startDate ?? dates.ongoing ?? null), endDate: ts(endDate),
      photos: input.photos, timeline, visible: input.visible,
      createdAt: old.exists ? old.get('createdAt') : FieldValue.serverTimestamp(),
      ...stamp,
    });
    tx.set(priv, {
      contractor: input.contractor, supervisor: input.supervisor, complaints: input.complaints,
      payments: beforePriv?.payments ?? [],
      log: [logLine(caller, input.note ? `${text} · "${input.note}"` : text), ...(beforePriv?.log ?? [])].slice(0, LOG_MAX),
      ...stamp,
    });
    if (moved && oldBudget && newBudget) {
      bumpBudget(tx, oldBudget, before.fy, { [`src.${before.fund}.spent`]: -spent, worksSpent: -spent });
      bumpBudget(tx, newBudget, input.fy, { [`src.${input.fund}.spent`]: spent, worksSpent: spent });
    }
    logActivity(actorOf(caller), before ? 'work.update' : 'work.create', { type: 'work', id }, `${titleOf(input)} — ${text}`, tx);
  });
  return { id };
});

export const setWorkVisible = onCall<{ id: string; visible: boolean }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'works.manage');
  const { id, visible } = req.data ?? ({} as { id: string; visible: boolean });
  if (!isId(id) || typeof visible !== 'boolean') fail('invalid-argument', 'invalid-input');
  const { ref, priv } = workRefs(id);
  await db.runTransaction(async (tx) => {
    const [w, p] = await Promise.all([tx.get(ref), tx.get(priv)]);
    if (!w.exists) fail('not-found', 'not-found');
    const text = visible ? 'ग्रामवासियों को दिखाया' : 'ग्रामवासियों से छिपाया';
    tx.update(ref, { visible, updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
    tx.set(priv, { log: [logLine(caller, text), ...((p.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX) }, { merge: true });
    logActivity(actorOf(caller), 'work.update', { type: 'work', id }, `${titleOf(w.data() as WorkDoc)} — ${text}`, tx);
  });
  return { ok: true };
});

export const addWorkPayment = onCall<{ id: string; payment: unknown }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'works.manage');
  const id = req.data?.id;
  const p = cleanPayment(req.data?.payment);
  if (!isId(id) || !p) fail('invalid-argument', 'invalid-input');
  const { ref, priv } = workRefs(id);
  await db.runTransaction(async (tx) => {
    const [w, pv] = await Promise.all([tx.get(ref), tx.get(priv)]);
    if (!w.exists) fail('not-found', 'not-found');
    const work = w.data() as WorkDoc;
    const budget = await tx.get(budgetRefs(work.fy).ref);
    const payment: Payment = { id: newId(), ...p, by: caller.m.name };
    const payments = [...((pv.get('payments') as Payment[]) ?? []), payment].sort((a, b) => a.at - b.at);
    tx.update(ref, { spentAmount: FieldValue.increment(p.amount), updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
    tx.set(priv, { payments, log: [logLine(caller, paymentText(p)), ...((pv.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX) }, { merge: true });
    bumpBudget(tx, budget, work.fy, { [`src.${work.fund}.spent`]: p.amount, worksSpent: p.amount });
    logActivity(actorOf(caller), 'work.payment', { type: 'work', id }, `${titleOf(work)} — ${paymentText(p)}`, tx);
  });
  return { ok: true };
});

export const removeWorkPayment = onCall<{ id: string; pid: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { id, pid, reason } = req.data ?? ({} as { id: string; pid: string; reason: string });
  if (!isId(id) || !isId(pid) || !isStr(reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  const { ref, priv } = workRefs(id);
  await db.runTransaction(async (tx) => {
    const [w, pv] = await Promise.all([tx.get(ref), tx.get(priv)]);
    if (!w.exists) fail('not-found', 'not-found');
    const work = w.data() as WorkDoc;
    const payments = (pv.get('payments') as Payment[]) ?? [];
    const p = payments.find((x) => x.id === pid);
    if (!p) fail('not-found', 'not-found');
    const budget = await tx.get(budgetRefs(work.fy).ref);
    const text = `${paymentText(p)} हटाई: ${reason.trim()}`;
    tx.update(ref, { spentAmount: FieldValue.increment(-p.amount), updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
    tx.set(priv, { payments: payments.filter((x) => x.id !== pid), log: [logLine(caller, text), ...((pv.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX) }, { merge: true });
    bumpBudget(tx, budget, work.fy, { [`src.${work.fund}.spent`]: -p.amount, worksSpent: -p.amount });
    logActivity(actorOf(caller), 'work.payment.delete', { type: 'work', id }, `${titleOf(work)} — ${text}`, tx);
  });
  return { ok: true };
});

export const deleteWork = onCall<{ id: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { id, reason } = req.data ?? ({} as { id: string; reason: string });
  if (!isId(id) || !isStr(reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  const { ref, priv } = workRefs(id);
  await db.runTransaction(async (tx) => {
    const w = await tx.get(ref);
    if (!w.exists) fail('not-found', 'not-found');
    const work = w.data() as WorkDoc;
    const budget = work.spentAmount ? await tx.get(budgetRefs(work.fy).ref) : null;
    tx.delete(priv);
    tx.delete(ref);
    if (budget) bumpBudget(tx, budget, work.fy, { [`src.${work.fund}.spent`]: -work.spentAmount, worksSpent: -work.spentAmount });
    logActivity(actorOf(caller), 'work.delete', { type: 'work', id },
      `${titleOf(work)} — हटाया${work.spentAmount ? ` (भुगतान ${lakhText(work.spentAmount)} बजट से घटाया)` : ''}: ${reason.trim()}`, tx);
  });
  await bucket().deleteFiles({ prefix: `public/works/${id}/` }).catch((e) => logger.warn(`photos of work ${id}`, e));
  return { ok: true };
});

// ---------- budget ----------
type Kind = 'receipt' | 'expense';
const entryText = (kind: Kind, e: Omit<Receipt, 'id' | 'by'> | Omit<Expense, 'id' | 'by'>) => (kind === 'receipt'
  ? `प्राप्त ${lakhText(e.amount)} — ${FUND_TEXT[e.fund].hi}${e.note ? `, ${e.note}` : ''}`
  : `खर्च ${lakhText(e.amount)} — ${HEAD_HI[(e as Expense).head]} (${FUND_TEXT[e.fund].hi})${e.note ? `, ${e.note}` : ''}`);
const deltaOf = (kind: Kind, e: Pick<Expense, 'fund' | 'amount'> & { head?: Expense['head'] }, sign: 1 | -1): Record<string, number> => (kind === 'receipt'
  ? { [`src.${e.fund}.received`]: sign * e.amount, receiptCount: sign }
  : { [`src.${e.fund}.spent`]: sign * e.amount, [`other.${e.head}`]: sign * e.amount, otherSpent: sign * e.amount });

export const addBudgetEntry = onCall<{ fy: string; kind: Kind; entry: unknown }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'budget.manage');
  const { fy, kind } = req.data ?? ({} as { fy: string; kind: Kind });
  if (!isFY(fy) || (kind !== 'receipt' && kind !== 'expense')) fail('invalid-argument', 'invalid-input');
  const e = cleanEntry(kind, req.data?.entry);
  if (!e) fail('invalid-argument', 'invalid-input');
  const { ref, ledger } = budgetRefs(fy);
  await db.runTransaction(async (tx) => {
    const [b, l] = await Promise.all([tx.get(ref), tx.get(ledger)]);
    const list = kind === 'receipt' ? 'receipts' : 'expenses';
    const entry = { id: newId(), ...e, by: caller.m.name };
    const text = entryText(kind, e);
    tx.set(ledger, {
      [list]: [...((l.get(list) as unknown[]) ?? []), entry],
      log: [logLine(caller, text), ...((l.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    bumpBudget(tx, b, fy, deltaOf(kind, e as Expense, 1), { updatedBy: caller.uid });
    logActivity(actorOf(caller), `budget.${kind}`, { type: 'budget', id: fy }, `बजट ${fy} — ${text}`, tx);
  });
  return { ok: true };
});

export const removeBudgetEntry = onCall<{ fy: string; kind: Kind; eid: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { fy, kind, eid, reason } = req.data ?? ({} as { fy: string; kind: Kind; eid: string; reason: string });
  if (!isFY(fy) || (kind !== 'receipt' && kind !== 'expense') || !isId(eid) || !isStr(reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  const { ref, ledger } = budgetRefs(fy);
  await db.runTransaction(async (tx) => {
    const [b, l] = await Promise.all([tx.get(ref), tx.get(ledger)]);
    const list = kind === 'receipt' ? 'receipts' : 'expenses';
    const all = (l.get(list) as (Receipt | Expense)[]) ?? [];
    const e = all.find((x) => x.id === eid);
    if (!e) fail('not-found', 'not-found');
    const text = `${entryText(kind, e)} — हटाया: ${reason.trim()}`;
    tx.set(ledger, {
      [list]: all.filter((x) => x.id !== eid),
      log: [logLine(caller, text), ...((l.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    bumpBudget(tx, b, fy, deltaOf(kind, e as Expense, -1), { updatedBy: caller.uid });
    logActivity(actorOf(caller), 'budget.delete', { type: 'budget', id: fy }, `बजट ${fy} — ${text}`, tx);
  });
  return { ok: true };
});

export const saveBudgetSettings = onCall<{ fy: string; visible: boolean; mgnregaPersonDays: number | null }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'budget.manage');
  const { fy, visible, mgnregaPersonDays: days } = req.data ?? ({} as { fy: string; visible: boolean; mgnregaPersonDays: number | null });
  if (!isFY(fy) || typeof visible !== 'boolean' || (days != null && !(Number.isInteger(days) && days >= 0 && days <= 10_000_000))) fail('invalid-argument', 'invalid-input');
  const { ref, ledger } = budgetRefs(fy);
  await db.runTransaction(async (tx) => {
    const [b, l] = await Promise.all([tx.get(ref), tx.get(ledger)]);
    const parts: string[] = [];
    if ((b.get('visible') ?? true) !== visible || !b.exists) parts.push(visible ? 'ग्रामवासियों को दिखाया' : 'ग्रामवासियों से छिपाया');
    if ((b.get('mgnregaPersonDays') ?? null) !== (days ?? null)) parts.push(`मनरेगा मानव दिवस ${days ?? '—'}`);
    if (!parts.length) return;
    const text = parts.join(', ');
    bumpBudget(tx, b, fy, {}, { visible, mgnregaPersonDays: days ?? null, updatedBy: caller.uid });
    tx.set(ledger, { log: [logLine(caller, text), ...((l.get('log') as LogEntry[]) ?? [])].slice(0, LOG_MAX) }, { merge: true });
    logActivity(actorOf(caller), 'budget.update', { type: 'budget', id: fy }, `बजट ${fy} — ${text}`, tx);
  });
  return { ok: true };
});

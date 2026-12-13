// Family register (docs/05-api.md#family-register): perm families.manage, delete Pradhan only.
// Everything goes through these callables, so every save, view and delete is logged and the
// village counts in stats/village stay in step. Clients can read only the summary docs
// (families/{id}) and stats/village; the private detail (members, last-4 numbers, mobile) is
// returned only by getFamily, which logs the view.
import { FieldValue, type DocumentReference, type Timestamp } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { callableOptions, db, fail, isId, isStr } from './lib/app.js';
import { logActivity } from './lib/activity.js';
import { actorOf, requirePerm, requirePradhan, type Caller } from './lib/guard.js';
import {
  changeText, cleanFamily, detailOf, followChangeText, summarise, tallyDelta, withFollow, FOLLOW, GAP_KEYS,
  type FamilyDetail, type FamilyInput, type FamilySummary, type Follow, type GapKey,
} from './lib/family.js';

const STATS = 'stats/village';
const HISTORY_MAX = 15;

interface HistoryEntry { at: number; by: string; text: string }

/** Dotted counter paths -> a nested object of increments for set(..., { merge: true }). */
export function incrementsOf(delta: Record<string, number>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, n] of Object.entries(delta)) {
    const keys = path.split('.');
    let o = out as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;
    o[keys[keys.length - 1]] = FieldValue.increment(n);
  }
  return out;
}

/** Rebuilds what was saved last time, to say what changed. */
function inputOf(s: FamilySummary, d: FamilyDetail): FamilyInput {
  return {
    ward: s.ward, house: s.house, mohalla: s.mohalla, head: s.head,
    phone: d.phone, janAadhaar4: d.janAadhaar4, ration: s.ration, rationLast4: d.rationLast4,
    jobCard: s.jobCard, jobDays: s.jobDays, houseType: s.houseType,
    houseFollow: s.follow.house ?? 'none', cardFollow: s.follow.card ?? 'none',
    toilet: s.toilet, tap: s.tap, lpg: s.lpg, power: s.power, members: d.members, consent: true,
  };
}

const label = (s: Pick<FamilySummary, 'house' | 'head'>) => `परिवार ${s.house} ${s.head}`;

export const saveFamily = onCall<{ id?: string; family: unknown }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'families.manage');
  const id = req.data?.id;
  if (id != null && !isId(id)) fail('invalid-argument', 'invalid-input');
  const wardCount = ((await db.doc('settings/village').get()).get('wardCount') as number) ?? 11;
  const input = cleanFamily(req.data?.family, wardCount);
  if (!input) fail('invalid-argument', 'invalid-input');

  // One family per house number in a ward.
  const same = await db.collection('families').where('ward', '==', input.ward).where('house', '==', input.house).limit(2).get();
  if (same.docs.some((x) => x.id !== id)) fail('already-exists', 'family-exists');

  const ref = id ? db.collection('families').doc(id) : db.collection('families').doc();
  await writeFamily(caller, ref, !!id, (before) => ({ input, text: changeText(before, input) }));
  return { id: ref.id };
});

/**
 * Saves a family in one transaction: summary, private detail with history, village counts and
 * the activity entry. make() gets what is saved now (null for a new family) and returns the new
 * data; it may fail() to stop.
 */
async function writeFamily(
  caller: Caller, ref: DocumentReference, mustExist: boolean,
  make: (before: FamilyInput | null) => { input: FamilyInput; text: string },
): Promise<void> {
  const detailRef = ref.collection('private').doc('detail');
  const actor = actorOf(caller);
  await db.runTransaction(async (tx) => {
    const [old, oldDetail] = await Promise.all([tx.get(ref), tx.get(detailRef)]);
    if (mustExist && !old.exists) fail('not-found', 'not-found');
    const before = old.exists ? old.data() as FamilySummary : null;
    const beforeInput = before && oldDetail.exists ? inputOf(before, oldDetail.data() as FamilyDetail) : null;
    const { input, text } = make(beforeInput);
    const summary = summarise(input);
    const history = ((oldDetail.get('history') as HistoryEntry[] | undefined) ?? []);
    const now = FieldValue.serverTimestamp();
    const stamp = { updatedAt: now, updatedBy: { uid: caller.uid, name: caller.m.name } };
    tx.set(ref, {
      ...summary, ...stamp,
      createdAt: old.exists ? old.get('createdAt') : now,
      createdBy: old.exists ? old.get('createdBy') : { uid: caller.uid, name: caller.m.name },
      consent: old.exists ? old.get('consent') : { at: now, by: caller.m.name },
    });
    tx.set(detailRef, {
      ...detailOf(input),
      history: [{ at: Date.now(), by: caller.m.name, text }, ...history].slice(0, HISTORY_MAX),
      ...stamp,
    });
    const delta = tallyDelta(before, summary);
    if (Object.keys(delta).length) tx.set(db.doc(STATS), { ...incrementsOf(delta), updatedAt: now }, { merge: true });
    logActivity(actor, old.exists ? 'family.update' : 'family.create', { type: 'family', id: ref.id }, `${label(summary)} — ${text}`, tx);
  });
}

/** One gap's follow-up from the scheme-gaps list (pid for a person's pension gap). */
export const setFollowUp = onCall<{ id: string; kind: string; pid?: string | null; follow: string }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'families.manage');
  const { id, kind, follow } = req.data ?? ({} as { id: string; kind: string; follow: string });
  const pid = req.data?.pid ?? null;
  if (!isId(id) || !(GAP_KEYS as string[]).includes(kind) || !(FOLLOW as readonly string[]).includes(follow)) fail('invalid-argument', 'invalid-input');
  if (pid != null && !(typeof pid === 'string' && /^[a-z0-9]{4,12}$/.test(pid))) fail('invalid-argument', 'invalid-input');
  const ref = db.collection('families').doc(id);
  await writeFamily(caller, ref, true, (before) => {
    if (!before) fail('not-found', 'not-found');
    const input = withFollow(before, kind as GapKey, pid, follow as Follow);
    if (!input) fail('failed-precondition', 'gap-closed');
    const name = pid ? before.members.find((m) => m.id === pid)?.name ?? null : null;
    return { input, text: followChangeText(kind as GapKey, name, follow as Follow) };
  });
  return { ok: true };
});

export const getFamily = onCall<{ id: string }>(callableOptions, async (req) => {
  const caller = await requirePerm(req, 'families.manage');
  const id = req.data?.id;
  if (!isId(id)) fail('invalid-argument', 'invalid-input');
  const ref = db.collection('families').doc(id);
  const [s, d] = await Promise.all([ref.get(), ref.collection('private').doc('detail').get()]);
  if (!s.exists) fail('not-found', 'not-found');
  const summary = s.data() as FamilySummary & { updatedAt?: Timestamp; createdAt?: Timestamp; consent?: { at?: Timestamp; by: string } };
  await logActivity(actorOf(caller), 'family.view', { type: 'family', id }, `${label(summary)} — देखा`);
  const ms = (t?: Timestamp) => t?.toMillis?.() ?? null;
  const detail = (d.data() ?? {}) as FamilyDetail & { history?: HistoryEntry[] };
  return {
    id,
    summary: {
      ...summary,
      updatedAt: ms(summary.updatedAt),
      createdAt: ms(summary.createdAt),
      consent: summary.consent ? { at: ms(summary.consent.at), by: summary.consent.by } : null,
    },
    detail: {
      phone: detail.phone ?? null,
      janAadhaar4: detail.janAadhaar4 ?? null,
      rationLast4: detail.rationLast4 ?? null,
      members: detail.members ?? [],
    },
    history: detail.history ?? [],
  };
});

export const deleteFamily = onCall<{ id: string; reason: string }>(callableOptions, async (req) => {
  const caller = await requirePradhan(req);
  const { id, reason } = req.data ?? ({} as { id: string; reason: string });
  if (!isId(id) || !isStr(reason, 3, 300)) fail('invalid-argument', 'invalid-input');
  const ref = db.collection('families').doc(id);
  await db.runTransaction(async (tx) => {
    const old = await tx.get(ref);
    if (!old.exists) fail('not-found', 'not-found');
    const before = old.data() as FamilySummary;
    tx.delete(ref.collection('private').doc('detail'));
    tx.delete(ref);
    tx.set(db.doc(STATS), { ...incrementsOf(tallyDelta(before, null)), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    logActivity(actorOf(caller), 'family.delete', { type: 'family', id }, `${label(before)} — हटाया: ${reason.trim()}`, tx);
  });
  return { ok: true };
});

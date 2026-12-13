import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { callableOptions, db, fail } from './lib/app.js';

interface VoteInput {
  pollId: string;
  optionId: string;
  deviceKey: string;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * votePoll: one vote per device (docs/05-api.md#votepoll).
 * Results are indicative, which the poll screen says.
 */
export const votePoll = onCall<VoteInput>(callableOptions, async (req) => {
  const { pollId, optionId, deviceKey } = req.data ?? ({} as VoteInput);
  if (![pollId, optionId, deviceKey].every((v) => typeof v === 'string' && ID.test(v))) {
    fail('invalid-argument', 'invalid-input');
  }

  const pollRef = db.doc(`polls/${pollId}`);
  const voteRef = pollRef.collection('votes').doc(deviceKey);
  const resultsRef = pollRef.collection('results').doc('summary');

  return db.runTransaction(async (tx) => {
    const [poll, vote, results] = await Promise.all([tx.get(pollRef), tx.get(voteRef), tx.get(resultsRef)]);
    if (!poll.exists || poll.get('status') !== 'open') fail('failed-precondition', 'poll-closed');
    const closesAt = poll.get('closesAt');
    if (closesAt && closesAt.toMillis() < Date.now()) fail('failed-precondition', 'poll-closed');
    const options: { id: string }[] = poll.get('options') ?? [];
    if (!options.some((o) => o.id === optionId)) fail('invalid-argument', 'invalid-input');
    if (vote.exists) fail('already-exists', 'already-voted');

    const counts: Record<string, number> = { ...(results.get('counts') ?? {}) };
    counts[optionId] = (counts[optionId] ?? 0) + 1;
    const total = (results.get('total') ?? 0) + 1;

    tx.create(voteRef, { optionId, at: FieldValue.serverTimestamp() });
    tx.set(resultsRef, { counts, total, updatedAt: FieldValue.serverTimestamp() });
    return { counts, total };
  });
});

// Audit log (docs/03-database-schema.md#activityid). Written only here; only the Pradhan can read it.
import { FieldValue, type Transaction } from 'firebase-admin/firestore';
import { db } from './app.js';

export interface Actor { uid: string | null; name: string; role: string }

export const VILLAGER: Actor = { uid: null, name: 'ग्रामवासी', role: 'villager' };
export const SYSTEM: Actor = { uid: null, name: 'सिस्टम', role: 'system' };

export function logActivity(
  actor: Actor,
  action: string,
  target: { type: string; id: string },
  summary: string,
  tx?: Transaction,
): Promise<unknown> | void {
  const ref = db.collection('activity').doc();
  const data = { at: FieldValue.serverTimestamp(), actor, action, target, summary: summary.slice(0, 500) };
  if (tx) {
    tx.create(ref, data);
    return;
  }
  return ref.create(data);
}

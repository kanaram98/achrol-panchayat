// Who is calling: auth levels from docs/05-api.md (member, perm:x, pradhan).
import type { CallableRequest } from 'firebase-functions/v2/https';
import { db, fail } from './app.js';

export type Perm = 'notices.post' | 'box.control' | 'complaints.assign' | 'content.edit' | 'polls.manage' | 'reports.view' | 'families.manage' | 'works.manage' | 'budget.manage';
export const PERMS: Perm[] = ['notices.post', 'box.control', 'complaints.assign', 'content.edit', 'polls.manage', 'reports.view', 'families.manage', 'works.manage', 'budget.manage'];

export interface Member {
  name: string;
  phone: string;
  role: 'pradhan' | 'staff' | 'ward';
  ward: number | null;
  designation: { hi: string; en?: string };
  perms: Partial<Record<Perm, true>>;
  active: boolean;
}

export interface Caller { uid: string; m: Member }

export const hasPerm = (m: Member, p: Perm) => m.role === 'pradhan' || m.perms?.[p] === true;

/** Signed in and an active member. */
export async function requireMember(req: CallableRequest): Promise<Caller> {
  const uid = req.auth?.uid;
  if (!uid) fail('unauthenticated', 'not-signed-in');
  const snap = await db.doc(`members/${uid}`).get();
  if (!snap.exists) fail('permission-denied', 'not-a-member');
  const m = snap.data() as Member;
  if (!m.active) fail('permission-denied', 'member-inactive');
  return { uid, m };
}

export async function requirePerm(req: CallableRequest, perm: Perm): Promise<Caller> {
  const c = await requireMember(req);
  if (!hasPerm(c.m, perm)) fail('permission-denied', 'no-permission');
  return c;
}

export async function requirePradhan(req: CallableRequest): Promise<Caller> {
  const c = await requireMember(req);
  if (c.m.role !== 'pradhan') fail('permission-denied', 'no-permission');
  return c;
}

/** The actor stamp used in notes and the activity log. */
export const actorOf = (c: Caller) => ({ uid: c.uid, name: c.m.name, role: c.m.role });

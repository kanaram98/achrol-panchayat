// Who is signed in to the staff panel: the Firebase user plus their live members/{uid} record.
// The record decides everything the panel shows; the server and rules check it again.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { setStaffHint } from '../lib/staffHint';
import { auth } from './fb';
import type { Member, Perm } from './types';

export type StaffState =
  | { status: 'loading' }
  | { status: 'out' }
  | { status: 'denied'; reason: 'not-a-member' | 'member-inactive' }
  | { status: 'in'; user: User; me: Member };

const Ctx = createContext<StaffState>({ status: 'loading' });

export function StaffProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StaffState>({ status: 'loading' });
  useEffect(() => {
    let stopMember: (() => void) | null = null;
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopMember?.();
      stopMember = null;
      if (!user) {
        setState({ status: 'out' });
        return;
      }
      setState({ status: 'loading' });
      stopMember = onSnapshot(
        doc(db, 'members', user.uid),
        (snap) => {
          if (!snap.exists()) setState({ status: 'denied', reason: 'not-a-member' });
          else {
            const me = { uid: snap.id, ...snap.data() } as Member;
            setState(me.active ? { status: 'in', user, me } : { status: 'denied', reason: 'member-inactive' });
          }
        },
        // The rules let only active members read members/: a refusal means the account was switched off.
        () => setState({ status: 'denied', reason: 'member-inactive' }),
      );
    });
    return () => {
      stopMember?.();
      stopAuth();
    };
  }, []);
  // Tell the villager pages (same device) whether someone is signed in to the panel.
  useEffect(() => {
    if (state.status === 'in') setStaffHint({ uid: state.me.uid, name: state.me.name });
    else if (state.status !== 'loading') setStaffHint(null);
  }, [state]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useStaffState = () => useContext(Ctx);

/** The signed-in member. Only for pages inside the staff shell, which guarantees one. */
export function useMe(): Member {
  const s = useContext(Ctx);
  if (s.status !== 'in') throw new Error('useMe outside the staff shell');
  return s.me;
}

export const isPradhan = (m: Member) => m.role === 'pradhan';
export const can = (m: Member, p: Perm) => m.role === 'pradhan' || m.perms?.[p] === true;
// Dashboards: each tab for those who may open it; the summary shows the sections they may see.
export const canComplaintDash = (m: Member) => can(m, 'reports.view');
export const canWorksDash = (m: Member) => can(m, 'works.manage') || can(m, 'budget.manage');
export const canVillageDash = (m: Member) => can(m, 'families.manage');
export const canSummary = (m: Member) => canComplaintDash(m) || canWorksDash(m) || canVillageDash(m);
/** Assign/reject a complaint: anonymous ones are the Pradhan's alone. */
export const canAssign = (m: Member, anonymous: boolean) => (anonymous ? isPradhan(m) : can(m, 'complaints.assign'));

export const logout = () => { setStaffHint(null); return signOut(auth); };

/** Where a member lands after signing in. */
export function homeOf(m: Member): string {
  if (canComplaintDash(m)) return '/staff/dashboard';
  if (can(m, 'complaints.assign')) return '/staff/complaints';
  if (m.role === 'ward') return '/staff/mine';
  const first = ([
    ['notices.post', '/staff/notices'], ['box.control', '/staff/box'], ['content.edit', '/staff/content'],
    ['polls.manage', '/staff/polls'], ['reports.view', '/staff/report'], ['families.manage', '/staff/wards'], ['works.manage', '/staff/works'], ['budget.manage', '/staff/budget'],
  ] as const).find(([p]) => can(m, p));
  return first ? first[1] : '/staff/mine';
}

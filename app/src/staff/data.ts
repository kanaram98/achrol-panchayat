// Live staff data. Queries always carry the same limits as the security rules
// (rules are not filters): non-Pradhan members ask only for named complaints or their own.
import { useMemo } from 'react';
import { collection, doc, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useDocData, useQueryData, type Live } from '../lib/data';
import { isPradhan } from './auth';
import type { Activity, BoxSession, Complaint, ComplaintNote, Member } from './types';
import type { Notice } from '../types';

const byNewest = (a: Complaint, b: Complaint) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now());

export const useMembers = () => {
  const live = useQueryData<Member & { id: string }>(collection(db, 'members'), []);
  const data = useMemo(() => live.data.map((m) => ({ ...m, uid: m.id }))
    .sort((a, b) => Number(b.role === 'pradhan') - Number(a.role === 'pradhan') || (a.ward ?? 0) - (b.ward ?? 0) || a.name.localeCompare(b.name, 'hi')), [live.data]);
  return { ...live, data };
};

/** Every complaint this member may see, newest first. */
export function useComplaints(me: Member, max = 500): Live<Complaint[]> {
  const pradhan = isPradhan(me);
  const all = useQueryData<Complaint>(
    pradhan
      ? query(collection(db, 'complaints'), orderBy('createdAt', 'desc'), limit(max))
      : query(collection(db, 'complaints'), where('anonymous', '==', false), orderBy('createdAt', 'desc'), limit(max)),
    [pradhan, max],
  );
  // Anonymous complaints assigned to this member are visible to them too.
  const mine = useQueryData<Complaint>(pradhan ? null : query(collection(db, 'complaints'), where('assigneeUid', '==', me.uid)), [pradhan, me.uid]);
  const data = useMemo(() => {
    if (pradhan) return all.data;
    const seen = new Set(all.data.map((c) => c.id));
    return [...all.data, ...mine.data.filter((c) => !seen.has(c.id))].sort(byNewest);
  }, [pradhan, all.data, mine.data]);
  return { ...all, data, loading: all.loading || (!pradhan && mine.loading) };
}

/** Complaints assigned to this member. */
export function useAssigned(uid: string): Live<Complaint[]> {
  const live = useQueryData<Complaint>(query(collection(db, 'complaints'), where('assigneeUid', '==', uid)), [uid]);
  const data = useMemo(() => live.data.slice().sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)), [live.data]);
  return { ...live, data };
}

export const useComplaint = (number: string | undefined) => useDocData<Complaint>(number ? doc(db, 'complaints', number) : null, [number]);
export const useNotes = (number: string | undefined) =>
  useQueryData<ComplaintNote>(number ? query(collection(db, 'complaints', number, 'notes'), orderBy('at', 'asc')) : null, [number]);

export const useSessions = (max = 20) =>
  useQueryData<BoxSession>(query(collection(db, 'boxSessions'), orderBy('openedAt', 'desc'), limit(max)), [max]);
export const useSession = (id: string | null | undefined) => useDocData<BoxSession>(id ? doc(db, 'boxSessions', id) : null, [id]);

export const useActivity = (max = 300) =>
  useQueryData<Activity>(query(collection(db, 'activity'), orderBy('at', 'desc'), limit(max)), [max]);

/** Every notice, drafts included (readable with notices.post), newest first. */
export const useStaffNotices = (max = 200) =>
  useQueryData<Notice>(query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(max)), [max]);

/** Open (assigned / in progress) complaints per member: Pradhan only (anonymous ones included). */
export function useAssignedOpenCounts(): Map<string, number> {
  const live = useQueryData<Complaint>(query(collection(db, 'complaints'), where('status', 'in', ['assigned', 'in_progress'])), []);
  return useMemo(() => {
    const m = new Map<string, number>();
    for (const c of live.data) if (c.assigneeUid) m.set(c.assigneeUid, (m.get(c.assigneeUid) ?? 0) + 1);
    return m;
  }, [live.data]);
}

// Small real-time data hooks over Firestore (onSnapshot), plus the app's standard queries.
import { useEffect, useState } from 'react';
import {
  collection, doc, limit as qLimit, onSnapshot, orderBy, query, where,
  type DocumentReference, type Query, type QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';
import type {
  BoxSettings, Budget, Contact, GalleryItem, Notice, OfficeService, Poll, PollResults,
  PortalLink, Scheme, TeamMember, Village, Work,
} from '../types';

export interface Live<T> {
  data: T;
  loading: boolean;
  error: Error | null;
  /** true while showing data from the offline cache */
  fromCache: boolean;
}

export function useQueryData<T>(q: Query | null, deps: unknown[]): Live<T[]> {
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: true, error: null, fromCache: false });
  useEffect(() => {
    if (!q) return;
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => setState({
        data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
        loading: false, error: null, fromCache: snap.metadata.fromCache,
      }),
      (error) => setState((s) => ({ ...s, loading: false, error })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export function useDocData<T>(ref: DocumentReference | null, deps: unknown[]): Live<T | null> {
  const [state, setState] = useState<Live<T | null>>({ data: null, loading: true, error: null, fromCache: false });
  useEffect(() => {
    if (!ref) return;
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snap) => setState({
        data: snap.exists() ? ({ id: snap.id, ...snap.data() } as T) : null,
        loading: false, error: null, fromCache: snap.metadata.fromCache,
      }),
      (error) => setState((s) => ({ ...s, loading: false, error })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

const col = (name: string, ...c: QueryConstraint[]) => query(collection(db, name), ...c);

// ---------- settings ----------
export const useBox = () => useDocData<BoxSettings>(doc(db, 'settings/box'), []);
export const useVillage = () => useDocData<Village>(doc(db, 'settings/village'), []);

// ---------- notices ----------
export function useNotices(max = 50) {
  return useQueryData<Notice>(
    col('notices', where('status', '==', 'published'), orderBy('pinned', 'desc'), orderBy('publishedAt', 'desc'), qLimit(max)),
    [max],
  );
}
export const useNotice = (id: string | undefined) =>
  useDocData<Notice>(id ? doc(db, 'notices', id) : null, [id]);

// ---------- content ----------
export const useSchemes = () => useQueryData<Scheme>(col('schemes', where('active', '==', true), orderBy('order')), []);
export const useScheme = (id: string | undefined) => useDocData<Scheme>(id ? doc(db, 'schemes', id) : null, [id]);
export const useContacts = () => useQueryData<Contact>(col('contacts', orderBy('order')), []);
export const useTeam = () => useQueryData<TeamMember>(col('team', orderBy('order')), []);
export const useWorks = (fy: string) =>
  useQueryData<Work>(col('works', where('fy', '==', fy), where('visible', '==', true), orderBy('startDate', 'desc')), [fy]);
export const useWork = (id: string | undefined) => useDocData<Work>(id ? doc(db, 'works', id) : null, [id]);
export const useBudget = (fy: string) => useDocData<Budget>(doc(db, 'budgets', fy), [fy]);
export const useGallery = () => useQueryData<GalleryItem>(col('gallery', orderBy('order')), []);
export const useServices = () => useQueryData<OfficeService>(col('services', orderBy('order')), []);
export const useLinks = () => useQueryData<PortalLink>(col('links', orderBy('order')), []);

// ---------- polls ----------
export const usePolls = () =>
  useQueryData<Poll>(col('polls', where('status', 'in', ['open', 'closed']), orderBy('createdAt', 'desc')), []);
export const usePollResults = (pollId: string) =>
  useDocData<PollResults>(doc(db, 'polls', pollId, 'results', 'summary'), [pollId]);

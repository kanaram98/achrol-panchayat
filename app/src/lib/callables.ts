// Typed wrappers for the Cloud Functions (docs/05-api.md) and their error reasons.
import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

function fn<I, O>(name: string, timeout = 30_000) {
  return (data: I) => httpsCallable<I, O>(functions, name, { timeout })(data).then((r) => r.data);
}

export type OtpPurpose = 'complaint' | 'staff';
export const requestOtp = fn<
  { phone: string; purpose: OtpPurpose; deviceKey: string; lang: 'hi' | 'en' },
  { sent: true; resendAfterSec: number; expiresInSec: number; testMode: boolean }
>('requestOtp');
export const verifyOtp = fn<{ phone: string; code: string; purpose: OtpPurpose }, { ticket?: string; expiresInMin?: number; customToken?: string }>('verifyOtp');

export type ComplaintCategory = 'water' | 'electricity' | 'road' | 'drain' | 'sanitation' | 'streetlight' | 'other';
export interface FileComplaintInput {
  ticket: string | null;
  anonymous: boolean;
  name: string | null;
  phone: string | null;
  ward: number;
  category: ComplaintCategory;
  description: string;
  landmark: string | null;
  location: { lat: number; lng: number } | null;
  photos: string[];
  deviceKey: string;
}
export const fileComplaint = fn<FileComplaintInput, { number: string }>('fileComplaint', 90_000);
export interface ComplaintStatusResult {
  number: string;
  category: ComplaintCategory;
  ward: number;
  status: 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
  filedAt: number;
  statusAt: number;
  /** Small data-URL copies of the resolution photos; empty unless resolved with photos. */
  photos: string[];
}
export const complaintStatus = fn<{ number: string; last4: string; deviceKey: string }, ComplaintStatusResult>('complaintStatus');
export const votePoll = fn<{ pollId: string; optionId: string; deviceKey: string }, { counts: Record<string, number>; total: number }>('votePoll');
export const registerDevice = fn<{ token: string; ward: number | null; previousWard?: number | null; platform?: string }, { topics: string[] }>('registerDevice');

// ---------- staff ----------
type Ok = { ok: true };
export const openBox = fn<{ closesAt: string | null; message: { hi: string; en?: string } | null; notify: boolean }, { sessionId: string }>('openBox');
export const closeBox = fn<{ nextOpening: { hi: string; en?: string } | null }, Ok>('closeBox');
export const assignComplaint = fn<{ number: string; assigneeUid: string; note?: string; priority?: 'normal' | 'urgent' }, Ok>('assignComplaint');
export const updateComplaint = fn<{ number: string; status: 'in_progress' | 'resolved'; note?: string; resolutionPhotos?: string[] }, Ok>('updateComplaint');
export const rejectComplaint = fn<{ number: string; reason: string }, Ok>('rejectComplaint');
export const reopenComplaint = fn<{ number: string; assigneeUid?: string; note: string }, Ok>('reopenComplaint');
export const addComplaintNote = fn<{ number: string; text: string }, Ok>('addComplaintNote');
export const deleteComplaint = fn<{ number: string; reason: string }, Ok>('deleteComplaint');
export const upsertMember = fn<{
  uid?: string; name: string; phone: string; role: 'staff' | 'ward'; ward: number | null;
  designation: { hi: string; en?: string }; perms: Record<string, boolean>;
}, { uid: string }>('upsertMember');
export const setMemberActive = fn<{ uid: string; active: boolean }, Ok>('setMemberActive');
export const deleteMember = fn<{ uid: string }, Ok>('deleteMember');
export const transferPradhan = fn<{ toUid: string; oldRole: 'staff' | 'inactive' }, Ok>('transferPradhan');

export interface ReportRow {
  number: string; ward: number; category: ComplaintCategory; status: 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
  anonymous: boolean; assigneeUid: string | null; assigneeName: string | null;
  createdAt: number; resolvedAt: number | null; rejectReason: string | null;
}
export const complaintReport = fn<{ from: number; to: number; open?: boolean }, { rows: ReportRow[]; truncated: boolean; open?: ReportRow[] }>('complaintReport', 60_000);

/** The `reason` a function failed with (docs/05-api.md#conventions); "network" when it never answered. */
export function reasonOf(e: unknown): string {
  const err = e as { details?: { reason?: string }; code?: string } | null;
  if (err?.details?.reason) return err.details.reason;
  // Direct Firestore/Storage writes refused by the security rules
  if (err?.code === 'permission-denied' || err?.code === 'storage/unauthorized') return 'permission-denied';
  if (!navigator.onLine || err?.code === 'functions/unavailable' || err?.code === 'functions/deadline-exceeded') return 'network';
  return 'unknown';
}
/** Seconds to wait, for "resend-too-soon". */
export const waitOf = (e: unknown): number => Number((e as { details?: { seconds?: number } })?.details?.seconds ?? 30);

// ---------- village register (perm families.manage; delete Pradhan only) ----------
export const saveFamily = fn<{ id?: string; family: import('../staff/family').FamilyInput }, { id: string }>('saveFamily');
export const getFamily = fn<{ id: string }, import('../staff/family').FamilyFull>('getFamily');
export const deleteFamily = fn<{ id: string; reason: string }, Ok>('deleteFamily');
export const setFollowUp = fn<{ id: string; kind: import('../staff/family').GapKey; pid?: string | null; follow: import('../staff/family').Follow }, Ok>('setFollowUp');

// ---------- works & budget (perm works.manage / budget.manage; deletes Pradhan only) ----------
type WorkIn = import('../staff/works').WorkInput;
export const saveWork = fn<{ id: string; create: boolean; work: WorkIn }, { id: string }>('saveWork');
export const setWorkVisible = fn<{ id: string; visible: boolean }, Ok>('setWorkVisible');
export const addWorkPayment = fn<{ id: string; payment: { at: number; label: string; to: string | null; amount: number } }, Ok>('addWorkPayment');
export const removeWorkPayment = fn<{ id: string; pid: string; reason: string }, Ok>('removeWorkPayment');
export const deleteWork = fn<{ id: string; reason: string }, Ok>('deleteWork');
export const addBudgetEntry = fn<{ fy: string; kind: 'receipt' | 'expense'; entry: Record<string, unknown> }, Ok>('addBudgetEntry');
export const removeBudgetEntry = fn<{ fy: string; kind: 'receipt' | 'expense'; eid: string; reason: string }, Ok>('removeBudgetEntry');
export const saveBudgetSettings = fn<{ fy: string; visible: boolean; mgnregaPersonDays: number | null }, Ok>('saveBudgetSettings');

// Server-written records the staff panel reads (docs/03-database-schema.md).
import type { Timestamp } from 'firebase/firestore';
import type { I18n } from '../types';
import type { ComplaintCategory } from '../lib/callables';

export type Perm = 'notices.post' | 'box.control' | 'complaints.assign' | 'content.edit' | 'polls.manage' | 'reports.view' | 'families.manage' | 'works.manage' | 'budget.manage';
export const PERMS: Perm[] = ['notices.post', 'box.control', 'complaints.assign', 'content.edit', 'polls.manage', 'reports.view', 'families.manage', 'works.manage', 'budget.manage'];
export type Role = 'pradhan' | 'staff' | 'ward';

export interface Member {
  uid: string;
  name: string;
  phone: string;
  role: Role;
  ward: number | null;
  designation: I18n;
  perms: Partial<Record<Perm, true>>;
  active: boolean;
  lastLoginAt: Timestamp | null;
  createdAt?: Timestamp;
}

export type ComplaintStatus = 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
export interface Complaint {
  id: string;
  number: string;
  year: number;
  seq: number;
  boxSessionId: string;
  category: ComplaintCategory;
  description: string;
  ward: number;
  landmark: string | null;
  location: { lat: number; lng: number } | null;
  photos: string[];
  anonymous: boolean;
  verified: boolean;
  complainant: { name: string; phone: string } | null;
  status: ComplaintStatus;
  priority: 'normal' | 'urgent';
  assigneeUid: string | null;
  assigneeName: string | null;
  assignedAt: Timestamp | null;
  assignedBy: string | null;
  resolution: { note: string; photos: string[]; at: Timestamp; by: string } | null;
  rejection: { reason: string; at: Timestamp; by: string } | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Actor { uid: string | null; name: string; role: string }
export interface ComplaintNote {
  id: string;
  type: 'assign' | 'status' | 'reject' | 'reopen' | 'note';
  text: string;
  from: string | null;
  to: string | null;
  by: Actor;
  at: Timestamp | null;
}

export interface BoxSession {
  id: string;
  openedAt: Timestamp;
  openedBy: { uid: string; name: string } | null;
  closedAt: Timestamp | null;
  closedBy: { uid: string; name: string } | null;
  autoClosed: boolean;
  closesAt: Timestamp | null;
  counts: { total: number; anonymous: number; unverified: number };
  noticeId: string | null;
}

export interface Activity {
  id: string;
  at: Timestamp | null;
  actor: Actor;
  action: string;
  target: { type: string; id: string };
  summary: string;
}

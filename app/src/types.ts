// Data types: one per Firestore collection (docs/03-database-schema.md).
import type { Timestamp } from 'firebase/firestore';

/** Bilingual text; Hindi is required, English optional (falls back to Hindi). */
export interface I18n {
  hi: string;
  en?: string;
}

export type Tone = 'green' | 'gold' | 'red' | 'blue';

export interface Doc {
  id: string;
}

export interface BoxSettings {
  isOpen: boolean;
  sessionId: string | null;
  openedAt: Timestamp | null;
  openedBy: { uid: string; name: string } | null;
  closesAt: Timestamp | null;
  message: I18n | null;
  nextOpening: I18n | null;
  lastClosedAt: Timestamp | null;
  updatedAt: Timestamp;
}

export interface Village {
  name: I18n;
  district: I18n;
  state: I18n;
  block: I18n | null;
  pin: string | null;
  wardCount: number;
  population: number | null;
  households: number | null;
  literacy: number | null;
  about: I18n;
  facilities: { icon: string; name: I18n; detail: I18n }[];
  office: {
    address: I18n;
    hours: { label: I18n; value: I18n }[];
    openDays: number[]; // 0 = Sunday
    openFrom: string; // "10:00"
    openTo: string; // "17:00"
    phone: string | null;
    email: string | null;
    lat: number | null;
    lng: number | null;
  };
}

export type NoticeCategory = 'general' | 'gramsabha' | 'urgent' | 'camp' | 'water' | 'electricity' | 'scheme' | 'box';

export interface Notice extends Doc {
  title: I18n;
  body: I18n;
  category: NoticeCategory;
  wards: number[];
  audioPath: string | null;
  attachments: { path: string; name: string; type: string; size?: number }[];
  pinned: boolean;
  status: 'draft' | 'published';
  notify: boolean;
  publishedAt: Timestamp;
  expiresAt: Timestamp | null;
  event: { at: Timestamp; endAt: Timestamp | null; place: I18n; chair: I18n | null } | null;
  source: I18n | null;
  createdBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type SchemeCategory =
  | 'housing' | 'employment' | 'farmer' | 'pension' | 'health'
  | 'education' | 'women-child' | 'sanitation' | 'food' | 'energy';

export interface Scheme extends Doc {
  name: I18n;
  level: 'central' | 'state' | 'both';
  category: SchemeCategory;
  icon: string;
  tone: Tone;
  summary: I18n;
  description: I18n;
  highlights: { label: I18n; value: I18n; note: I18n }[];
  eligibility: I18n[];
  notEligible: I18n | null;
  documents: I18n[];
  howToApply: { title: I18n; detail: I18n }[];
  officialUrl: string | null;
  featured: boolean;
  order: number;
  active: boolean;
}

export interface Contact extends Doc {
  scope: 'helpline' | 'local';
  icon: string;
  name: I18n;
  phone: string;
  display?: string;
  note: I18n | null;
  sos: boolean;
  urgent?: boolean;
  order: number;
}

export interface TeamMember extends Doc {
  group: 'head' | 'office' | 'ward';
  name: I18n;
  designation: I18n;
  ward: number | null;
  phone: string | null;
  showPhone: boolean;
  /** Plain text, any language, as the person typed it. */
  address: string | null;
  showAddress: boolean;
  /** Storage path, e.g. public/team/t1/1734000000000.webp */
  photoPath: string | null;
  message: I18n | null;
  hours: I18n | null;
  order: number;
  /** Set when this person also logs in (members/{uid}); they can then edit their own card. */
  memberUid: string | null;
}

export interface Work extends Doc {
  fy: string;
  title: I18n;
  description: I18n;
  wards: number[]; // [] = whole village
  fundSource: I18n;
  sanctionedAmount: number;
  spentAmount: number;
  progress: number;
  status: 'planned' | 'ongoing' | 'completed';
  startDate: Timestamp | null;
  endDate: Timestamp | null;
  photos: { before: string[]; after: string[] };
}

export interface Budget extends Doc {
  fy: string;
  received: { label: I18n; amount: number }[];
  spent: { label: I18n; amount: number }[];
  mgnregaPersonDays: number | null;
}

export interface GalleryItem extends Doc {
  path: string | null; // null = placeholder (dummy data)
  caption: I18n;
  album: I18n | null;
  kind: 'photo' | 'video';
  count: number | null;
  tone: number;
  featured?: boolean;
  wide?: boolean;
  takenAt: Timestamp | null;
  order: number;
}

export interface OfficeService extends Doc {
  icon: string;
  name: I18n;
  documents: I18n;
  duration: I18n;
  fee: I18n | null;
  order: number;
}

export interface PortalLink extends Doc {
  icon: string;
  name: I18n;
  url: string;
  order: number;
}

export interface Poll extends Doc {
  question: I18n;
  options: { id: string; label: I18n }[];
  status: 'draft' | 'open' | 'closed';
  wards: number[];
  closesAt: Timestamp | null;
  outcome: I18n | null;
  outcomeStatus: 'done' | 'progress' | null;
  createdAt: Timestamp;
}

export interface PollResults {
  counts: Record<string, number>;
  total: number;
}

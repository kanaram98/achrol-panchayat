// Small shared building blocks used across pages.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ChevronRight, CircleCheck, Clock, Inbox, Landmark, Loader, Megaphone, Archive, Droplets, Zap,
  ScrollText, Tent, HeartPulse, TriangleExclamationPoint, Sparkles, X,
} from 'lucide-react';
import { useLang } from '../lib/i18n';
import { relDay, shortDate, weekday, monthShort, wardsLabel } from '../lib/format';
import type { Contact, Notice, NoticeCategory, Work } from '../types';
import type { Timestamp } from 'firebase/firestore';

export function PageHead({ title, sub, crumbs, children }: { title: string; sub?: string; crumbs?: ReactNode; children?: ReactNode }) {
  const { t } = useLang();
  return (
    <div className={`page-head${children ? ' row-between wrap' : ''}`} style={children ? { alignItems: 'flex-end' } : undefined}>
      <div>
        <div className="crumbs"><Link to="/">{t('nav.home')}</Link> / {crumbs ?? title}</div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({ title, to, linkText, children }: { title: ReactNode; to?: string; linkText?: string; children?: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {to && <Link to={to}>{linkText} <ChevronRight /></Link>}
      {children}
    </div>
  );
}

export function Skeleton({ h = 72, count = 3 }: { h?: number; count?: number }) {
  return (
    <div className="stack" aria-busy="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skel" style={{ height: h }} />)}
    </div>
  );
}

export function Empty({ icon = <Inbox />, text }: { icon?: ReactNode; text: string }) {
  return <div className="empty card flat">{icon}<div>{text}</div></div>;
}

export function LoadError() {
  const { t } = useLang();
  return <div className="alert" role="alert"><div className="ico"><TriangleExclamationPoint /></div><div className="small">{t('common.loadError')}</div></div>;
}

/**
 * Popup panel: slides up from the bottom on phones, a small centred box on desktop.
 * Built on <dialog>, so Esc, focus trapping and screen-reader semantics come free.
 * Closes on ✕, Esc or a tap outside; the parent decides what "close" means
 * (Team uses the URL, so the phone's Back button closes it too).
 */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const { t } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      // Esc closes the dialog natively; report it only while the parent still thinks it's open.
      onClose={() => { if (open) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sheet-in">
        <button type="button" className="sheet-x" onClick={onClose} aria-label={t('common.close')}><X /></button>
        {children}
      </div>
    </dialog>
  );
}

// ---------- notices ----------
export const noticeMeta: Record<NoticeCategory, { icon: ReactNode; tone: string; tag: string }> = {
  urgent: { icon: <TriangleExclamationPoint />, tone: 'red', tag: 'red' },
  gramsabha: { icon: <Landmark />, tone: 'gold', tag: 'gold' },
  camp: { icon: <HeartPulse />, tone: '', tag: '' },
  scheme: { icon: <ScrollText />, tone: 'blue', tag: 'grey' },
  water: { icon: <Droplets />, tone: 'blue', tag: 'grey' },
  electricity: { icon: <Zap />, tone: 'gold', tag: 'grey' },
  box: { icon: <Archive />, tone: '', tag: '' },
  general: { icon: <Megaphone />, tone: '', tag: 'grey' },
};
export const campIcon = <Tent />;

export function NoticeTag({ category }: { category: NoticeCategory }) {
  const { t } = useLang();
  return <span className={`tag ${noticeMeta[category].tag}`}>{t(`notice.cat.${category}`)}</span>;
}

export function NoticeRow({ n, showSummary = false, small = false }: { n: Notice; showSummary?: boolean; small?: boolean }) {
  const { t, tr, lang } = useLang();
  const meta = noticeMeta[n.category];
  const to = n.category === 'box' ? '/complaint' : `/notices/${n.id}`;
  const summary = tr(n.body).split('\n')[0].replace(/\*\*/g, '');
  return (
    <Link className="li" to={to}>
      <span className={`ico sm ${meta.tone}`}>{meta.icon}</span>
      <div style={{ minWidth: 0 }}>
        <div className={`title${small ? ' small' : ''}`}>{tr(n.title)}</div>
        {showSummary && <p className="subtle" style={{ marginTop: 2 }}>{summary.length > 110 ? `${summary.slice(0, 110)}…` : summary}</p>}
        <div className="meta">
          {!small && <NoticeTag category={n.category} />}
          {n.wards.length > 0 && !small && <span className="tag grey">{wardsLabel(n.wards, t)}</span>}
          <span>{relDay(n.publishedAt, lang, t, showSummary)}</span>
          {n.audioPath && <span>{t('notice.listen')}</span>}
        </div>
      </div>
      {!small && <ChevronRight className="chev" />}
    </Link>
  );
}

export function DateBlock({ at }: { at: Timestamp }) {
  const { lang } = useLang();
  return (
    <div className="dateblock">
      <div className="m">{monthShort(at, lang)}</div>
      <div className="d">{at.toDate().getDate()}</div>
      <div className="w">{weekday(at, lang)}</div>
    </div>
  );
}

// ---------- works ----------
export function WorkStatus({ status }: { status: Work['status'] }) {
  const { t } = useLang();
  if (status === 'completed') return <span className="badge st-done"><CircleCheck />{t('works.status.completed')}</span>;
  if (status === 'ongoing') return <span className="badge st-progress"><Loader />{t('works.status.ongoing')}</span>;
  return <span className="badge st-pending"><Clock />{t('works.status.planned')}</span>;
}

export function Progress({ value, showLabel = true }: { value: number; showLabel?: boolean }) {
  return (
    <div className="row" style={{ gap: 8 }}>
      <div className="progress" style={{ flex: 1 }} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${value}%` }} />
      </div>
      {showLabel && <span className="small bold">{value}%</span>}
    </div>
  );
}

// ---------- emergency tiles (112 / 108 / 101) ----------
export function EmergencyTiles({ contacts }: { contacts: Contact[] }) {
  const { tr } = useLang();
  const top = contacts.filter((c) => c.sos || c.urgent).slice(0, 3);
  return (
    <div className="grid" style={{ gap: 10, gridTemplateColumns: 'repeat(3,1fr)' }}>
      {top.map((c) => (
        <a key={c.id} className={`btn ${c.sos ? 'btn-danger' : 'btn-outline'} btn-sm`} href={`tel:${c.phone}`}
          style={{ flexDirection: 'column', height: 'auto', padding: '10px 4px', gap: 2 }}>
          <span style={{ fontSize: 20, lineHeight: 1.2, color: c.sos ? undefined : 'var(--terracotta-600)' }}>{c.display ?? c.phone}</span>
          <span className="xs">{tr(c.name)}</span>
        </a>
      ))}
    </div>
  );
}

export function DummyNote({ children }: { children: ReactNode }) {
  return <p className="subtle xs" style={{ marginTop: 10 }}><Sparkles style={{ width: 12, height: 12, display: 'inline', marginRight: 4 }} />{children}</p>;
}

export { shortDate };

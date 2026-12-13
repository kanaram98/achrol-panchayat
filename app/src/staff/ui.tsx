// Small pieces shared by staff screens.
import { useEffect, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, CircleDot, Clock, Loader, Lock, UserCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router';
import { initials } from '../pages/Team';
import { useLang } from '../lib/i18n';
import { publicFileUrl } from '../lib/firebase';
import { Sheet } from '../components/ui';
import { privateFileUrl } from './fb';
import { useL } from './l';
import type { ComplaintStatus, Member } from './types';

export function Avatar({ name, seed, photoPath, size }: { name: string; seed: string; photoPath?: string | null; size?: number }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const style = size ? { width: size, height: size, fontSize: Math.round(size * 0.36) } : undefined;
  return (
    <div className={`avatar av${(h % 6) + 1}`} style={style} aria-hidden="true">
      {photoPath ? <img src={publicFileUrl(photoPath)} alt="" /> : initials(name)}
    </div>
  );
}

export function useStatusText() {
  const L = useL();
  return (s: ComplaintStatus) => ({
    new: L('नई', 'New'), assigned: L('सौंपी गई', 'Assigned'), in_progress: L('काम जारी', 'In progress'),
    resolved: L('हल हुई', 'Resolved'), rejected: L('अस्वीकार', 'Rejected'),
  })[s];
}
const statusClass: Record<ComplaintStatus, string> = {
  new: 'st-new', assigned: 'st-pending', in_progress: 'st-progress', resolved: 'st-done', rejected: 'st-rejected',
};
const statusIcon: Record<ComplaintStatus, ReactNode> = {
  new: <CircleDot />, assigned: <UserCheck />, in_progress: <Loader />, resolved: <CircleCheck />, rejected: <XCircle />,
};
export function StatusBadge({ status }: { status: ComplaintStatus }) {
  const text = useStatusText();
  return <span className={`badge ${statusClass[status]}`}>{statusIcon[status]}{text(status)}</span>;
}

export function UrgentTag() {
  const L = useL();
  return <span className="tag red"><CircleAlert />{L('ज़रूरी', 'Urgent')}</span>;
}

export function roleText(m: Pick<Member, 'role' | 'ward'>, L: (hi: string, en: string) => string) {
  if (m.role === 'pradhan') return L('प्रधान', 'Pradhan');
  if (m.role === 'ward') return m.ward ? L(`वार्ड पंच · वार्ड ${m.ward}`, `Ward member · Ward ${m.ward}`) : L('वार्ड पंच', 'Ward member');
  return L('स्टाफ', 'Staff');
}

export function Loading() {
  return <div className="stack"><div className="skel" style={{ height: 120 }} /><div className="skel" style={{ height: 220 }} /></div>;
}

/** A photo from private Storage (complaint photos), loaded with the member's token. */
export function PrivatePhoto({ path, alt = '' }: { path: string; alt?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    privateFileUrl(path).then((u) => live && setUrl(u), () => live && setFailed(true));
    return () => { live = false; };
  }, [path]);
  if (failed) return <div className="ph" style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><CircleAlert /></div>;
  return url ? <img src={url} alt={alt} /> : <div className="skel" style={{ width: '100%', height: '100%' }} />;
}

/** Full-screen photo viewer over a list of private photos. */
export function PhotoViewer({ paths, index, onClose }: { paths: string[]; index: number | null; onClose: () => void }) {
  const [i, setI] = useState(index ?? 0);
  const { t } = useLang();
  useEffect(() => { if (index != null) setI(index); }, [index]);
  return (
    <Sheet open={index != null} onClose={onClose} label={t('common.close')}>
      {index != null && (
        <div>
          <div style={{ borderRadius: 14, overflow: 'hidden', background: '#000', aspectRatio: '4 / 3' }}>
            <PrivatePhoto path={paths[i]} />
          </div>
          {paths.length > 1 && (
            <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: 10 }}>
              {paths.map((p, k) => (
                <button key={p} className={`btn btn-sm ${k === i ? 'btn-primary' : 'btn-outline'}`} onClick={() => setI(k)}>{k + 1}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** "12 मिनट पहले" style relative time. */
export function useAgo() {
  const L = useL();
  return (d: Date | null | undefined) => {
    if (!d) return '';
    const min = Math.round((Date.now() - d.getTime()) / 60_000);
    if (min < 1) return L('अभी', 'just now');
    if (min < 60) return L(`${min} मिनट पहले`, `${min} min ago`);
    const h = Math.round(min / 60);
    if (h < 24) return L(`${h} घंटे पहले`, `${h} h ago`);
    const days = Math.round(h / 24);
    return L(`${days} दिन पहले`, `${days} d ago`);
  };
}

export function Clocked({ children }: { children: ReactNode }) {
  return <span className="row xs muted" style={{ gap: 4 }}><Clock style={{ width: 13, height: 13 }} />{children}</span>;
}

/** Confirmation sheet with a required reason (reject, delete…). */
export function ConfirmSheet({ open, onClose, title, text, confirmLabel, danger, needReason, reasonLabel, busy, error, onConfirm, children }: {
  open: boolean; onClose: () => void; title: string; text?: string; confirmLabel: string; danger?: boolean;
  needReason?: boolean; reasonLabel?: string; busy?: boolean; error?: string; onConfirm: (reason: string) => void; children?: ReactNode;
}) {
  const [reason, setReason] = useState('');
  const L = useL();
  useEffect(() => { if (open) setReason(''); }, [open]);
  const ok = !needReason || reason.trim().length >= 3;
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <h2 style={{ fontSize: 20 }}>{title}</h2>
      {text && <p className="subtle" style={{ marginTop: 6 }}>{text}</p>}
      {children}
      {needReason && (
        <div className="field" style={{ marginTop: 14 }}>
          <label className="lbl" htmlFor="confirm-reason">{reasonLabel ?? L('कारण', 'Reason')} <span className="req">*</span></label>
          <textarea id="confirm-reason" className="input" style={{ minHeight: 80 }} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      {error && <p className="err-text" role="alert">{error}</p>}
      <div className="grid g-2 tight" style={{ gap: 10, marginTop: 16 }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>{L('रद्द करें', 'Cancel')}</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={!ok || busy} onClick={() => onConfirm(reason.trim())}>{confirmLabel}</button>
      </div>
    </Sheet>
  );
}

/** Shown when a member opens a page their permissions do not cover. */
export function NoPermission() {
  const L = useL();
  return (
    <div className="card card-l" style={{ maxWidth: 520 }}>
      <span className="ico lg red"><Lock /></span>
      <h2 style={{ fontSize: 20, marginTop: 12 }}>{L('यह पेज आपके लिए नहीं है', 'This page is not available to you')}</h2>
      <p className="subtle" style={{ marginTop: 6 }}>{L('इसके लिए प्रधान से अनुमति लें।', 'Ask the Pradhan for permission.')}</p>
      <Link className="btn btn-outline" style={{ marginTop: 14 }} to="/staff">{L('मेरे होम पर जाएं', 'Go to my home')}</Link>
    </div>
  );
}

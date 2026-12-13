// All complaints this member may see (design/prototype/admin-complaints.html): filters by status,
// ward, type and box opening, a search, a table on desktop and cards on phones.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CircleAlert, CircleCheck, CircleX, Clock, EyeOff, Image, Inbox, Loader, Search, UserPlus } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { relDay, shortDate } from '../../lib/format';
import { categoryIcon, CATEGORIES } from '../../components/complaint';
import { canAssign, isPradhan, useMe } from '../auth';
import { useComplaints, useSessions } from '../data';
import { useL } from '../l';
import { Loading, StatusBadge, UrgentTag } from '../ui';
import type { Complaint } from '../types';

type StatusFilter = 'all' | 'new' | 'open' | 'resolved' | 'rejected' | 'anon';
const PAGE = 50;

export default function Complaints() {
  const L = useL();
  const { t, lang } = useLang();
  usePageTitle(L('शिकायतें', 'Complaints'));
  const me = useMe();
  const pradhan = isPradhan(me);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const complaints = useComplaints(me);
  const sessions = useSessions(12);
  const [shown, setShown] = useState(PAGE);

  const status = (params.get('status') ?? 'all') as StatusFilter;
  const ward = params.get('ward') ?? '';
  const cat = params.get('cat') ?? '';
  const session = params.get('session') ?? '';
  const q = params.get('q') ?? '';
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v && v !== 'all') next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
    setShown(PAGE);
  };

  const matchStatus = (c: Complaint, s: StatusFilter) =>
    s === 'all' || (s === 'anon' ? c.anonymous : s === 'open' ? c.status === 'assigned' || c.status === 'in_progress' : c.status === s);

  const base = useMemo(() => complaints.data.filter((c) =>
    (!ward || c.ward === Number(ward)) && (!cat || c.category === cat) && (!session || c.boxSessionId === session)
    && (!q || matches(c, q))), [complaints.data, ward, cat, session, q]);
  const list = base.filter((c) => matchStatus(c, status));
  const count = (s: StatusFilter) => base.filter((c) => matchStatus(c, s)).length;
  const anonWaiting = pradhan ? complaints.data.filter((c) => c.anonymous && c.status === 'new').length : 0;

  if (complaints.loading && !complaints.data.length) return <Loading />;

  const chips: { id: StatusFilter; icon?: ReactNode; label: string }[] = [
    { id: 'all', label: L('सभी', 'All') },
    { id: 'new', icon: <Clock />, label: L('नई', 'New') },
    { id: 'open', icon: <Loader />, label: L('प्रगति पर', 'In progress') },
    { id: 'resolved', icon: <CircleCheck />, label: L('हल', 'Resolved') },
    { id: 'rejected', icon: <CircleX />, label: L('अस्वीकार', 'Rejected') },
    ...(pradhan ? [{ id: 'anon' as const, icon: <EyeOff />, label: L('गुप्त', 'Anonymous') }] : []),
  ];
  const wards = Array.from(new Set(complaints.data.map((c) => c.ward))).sort((a, b) => a - b);
  const who = (c: Complaint) => (c.anonymous ? <span className="tag"><EyeOff />{L('गुप्त', 'Anonymous')}</span> : c.complainant?.name ?? '—');

  return (
    <>
      <div className="stack" style={{ gap: 10, marginBottom: 14 }}>
        <div className="input with-ic" style={{ maxWidth: 520 }}>
          <Search />
          <input type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder={L('नंबर, नाम, मोबाइल या शब्द खोजें…', 'Search number, name, mobile or words…')} aria-label={L('खोजें', 'Search')} style={{ fontWeight: 500, fontSize: 15 }} />
        </div>
        <div className="chips">
          {chips.map((c) => (
            <button key={c.id} className={`chip${status === c.id ? ' on' : ''}`} onClick={() => set('status', c.id)}>{c.icon}{c.label} {count(c.id)}</button>
          ))}
        </div>
        <div className="filters">
          <select className="input" value={ward} onChange={(e) => set('ward', e.target.value)} aria-label={L('वार्ड', 'Ward')}>
            <option value="">{L('सभी वार्ड', 'All wards')}</option>
            {wards.map((w) => <option key={w} value={w}>{L(`वार्ड ${w}`, `Ward ${w}`)}</option>)}
          </select>
          <select className="input" value={cat} onChange={(e) => set('cat', e.target.value)} aria-label={L('प्रकार', 'Type')}>
            <option value="">{L('सभी प्रकार', 'All types')}</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{t(`cf.cat.${c.id}`)}</option>)}
          </select>
          <select className="input" value={session} onChange={(e) => set('session', e.target.value)} aria-label={L('पेटी', 'Box opening')}>
            <option value="">{L('हर बार की पेटी', 'Every box opening')}</option>
            {sessions.data.map((s) => <option key={s.id} value={s.id}>{L('पेटी', 'Box')}: {shortDate(s.openedAt, lang)}</option>)}
          </select>
        </div>
      </div>

      {anonWaiting > 0 && status !== 'anon' && (
        <div className="card row wrap" style={{ background: 'var(--green-900)', color: '#fff', borderColor: 'var(--green-900)', marginBottom: 16, gap: 12 }}>
          <span className="ico" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}><EyeOff /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="bold">{L(`${anonWaiting} गुप्त शिकायतें सौंपे जाने का इंतज़ार कर रही हैं`, `${anonWaiting} anonymous complaints are waiting to be assigned`)}</div>
            <div className="xs" style={{ color: '#b9d3c4', lineHeight: 1.6 }}>{L('ये केवल आपको दिखती हैं। सौंपने पर सौंपे गए सदस्य को भी दिखेंगी। शिकायतकर्ता का नाम और नंबर किसी को नहीं दिखता।', 'Only you can see these. Once assigned, the assignee sees them too. Nobody sees who filed them.')}</div>
          </div>
          <button className="btn btn-accent btn-sm" onClick={() => set('status', 'anon')}><UserPlus />{L('देखें और सौंपें', 'View and assign')}</button>
        </div>
      )}

      {!list.length ? (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <span className="ico lg" style={{ margin: '0 auto' }}><Inbox /></span>
          <p className="subtle" style={{ marginTop: 10 }}>{L('इन फ़िल्टर में कोई शिकायत नहीं।', 'No complaints match these filters.')}</p>
        </div>
      ) : (
        <>
          <div className="table-wrap wide-only">
            <table className="table">
              <thead><tr>
                <th>{L('नंबर', 'Number')}</th><th>{L('समस्या', 'Problem')}</th><th>{L('वार्ड', 'Ward')}</th><th>{L('शिकायतकर्ता', 'Filed by')}</th>
                <th>{L('दिनांक', 'Date')}</th><th>{L('सौंपा गया', 'Assigned to')}</th><th>{L('स्थिति', 'Status')}</th>
              </tr></thead>
              <tbody>
                {list.slice(0, shown).map((c) => (
                  <tr key={c.id} className="click" onClick={() => navigate(`/staff/complaints/${c.number}`)}>
                    <td className="semi"><Link to={`/staff/complaints/${c.number}`} style={{ color: 'var(--green-700)' }} onClick={(e) => e.stopPropagation()}>{c.number.slice(-4)}</Link></td>
                    <td>
                      <div className="row" style={{ gap: 8, maxWidth: 380 }}>
                        <span style={{ color: 'var(--green-700)', display: 'inline-flex' }}>{categoryIcon(c.category)}</span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</span>
                        {c.photos.length > 0 && <Image style={{ color: 'var(--ink-3)', width: 16, flex: 'none' }} aria-label={L('फोटो', 'photo')} />}
                        {c.priority === 'urgent' && <UrgentTag />}
                      </div>
                    </td>
                    <td>{c.ward}</td>
                    <td>{who(c)}{!c.verified && <span className="badge st-pending" style={{ fontSize: 11, padding: '1px 6px', marginLeft: 4 }} title={L('सत्यापित नहीं', 'Not verified')}><CircleAlert /></span>}</td>
                    <td>{relDay(c.createdAt, lang, t)}</td>
                    <td className="small">{c.assigneeName ?? (canAssign(me, c.anonymous) && c.status === 'new' ? <span className="semi" style={{ color: 'var(--green-700)' }}>+ {L('सौंपें', 'Assign')}</span> : '—')}</td>
                    <td><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid narrow-only" style={{ gap: 10 }}>
            {list.slice(0, shown).map((c) => (
              <Link key={c.id} className="card" to={`/staff/complaints/${c.number}`} style={{ display: 'block', color: 'inherit' }}>
                <div className="row-between"><span className="semi small">{c.number}</span><StatusBadge status={c.status} /></div>
                <div className="row" style={{ marginTop: 8, alignItems: 'flex-start' }}>
                  <span className="ico sm">{categoryIcon(c.category)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="semi" style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.description}</div>
                    <div className="subtle">{L(`वार्ड ${c.ward}`, `Ward ${c.ward}`)} · {who(c)} · {relDay(c.createdAt, lang, t, true)}</div>
                    {c.assigneeName && <div className="subtle">{L('सौंपा', 'Assigned')}: {c.assigneeName}</div>}
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      {c.priority === 'urgent' && <UrgentTag />}
                      {!c.verified && <span className="badge st-pending" style={{ fontSize: 11, padding: '1px 6px' }}><CircleAlert />{L('सत्यापित नहीं', 'Not verified')}</span>}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="row-between subtle small" style={{ padding: '12px 4px' }}>
            <span>{L(`${list.length} में से ${Math.min(shown, list.length)}`, `${Math.min(shown, list.length)} of ${list.length}`)}</span>
            {shown < list.length && <button className="btn btn-outline btn-sm" onClick={() => setShown(shown + PAGE)}>{L('और दिखाएं', 'Show more')}</button>}
          </div>
        </>
      )}
    </>
  );
}

function matches(c: Complaint, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const digits = s.replace(/\D/g, '');
  return c.number.toLowerCase().includes(s)
    || c.description.toLowerCase().includes(s)
    || (c.landmark ?? '').toLowerCase().includes(s)
    || (c.complainant?.name ?? '').toLowerCase().includes(s)
    || (digits.length >= 4 && ((c.complainant?.phone ?? '').includes(digits) || c.number.includes(digits)));
}

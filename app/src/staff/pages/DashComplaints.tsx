// Complaints dashboard (design/prototype/admin-dash-complaints.html): received, resolved, days to
// resolve and complaints open 7+ days, against the period before; a month chart, types and
// statuses, who is resolving how many, and the list of old open complaints.
import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, CircleCheck, FileDown, Inbox, Lock, Timer, TriangleAlert } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { currentFY, monthShort, num } from '../../lib/format';
import { categoryIcon } from '../../components/complaint';
import { canComplaintDash, isPradhan, useMe } from '../auth';
import { useL, type LFn } from '../l';
import { Loading, NoPermission, StatusBadge } from '../ui';
import DashTabs from '../DashTabs';
import { ColChart, HBars, Tile } from '../charts';
import { useComplaintDash, type ComplaintDash, type MemberRow, type Period } from '../dashComplaints';

const DAY = 86_400_000;
const SHOWN = 5;

export default function DashComplaints() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('शिकायतें — डैशबोर्ड', 'Complaints dashboard'));
  if (!canComplaintDash(me)) return <NoPermission />;
  return <Complaints />;
}

export const periodText = (p: Period, L: LFn) => (p === 'month' ? L('इस माह', 'This month') : p === '3m' ? L('3 माह', '3 months') : currentFY());
const prevText = (p: Period, L: LFn) => (p === 'month' ? L('पिछले माह', 'last month') : p === '3m' ? L('पिछले 3 माह', 'previous 3 months') : L('पिछले वर्ष', 'last year'));

/** The four numbers, shared with the summary page. */
export function ComplaintTiles({ d, p }: { d: ComplaintDash; p: Period }) {
  const L = useL();
  const diff = d.received - d.prevReceived;
  return (
    <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="dc-stats">
      <Tile icon={<Inbox />} label={L('आईं', 'Received')} value={num(d.received)} v={d.received} to="/staff/complaints"
        delta={`${prevText(p, L)} ${num(d.prevReceived)} · ${diff >= 0 ? '+' : '−'}${num(Math.abs(diff))}`} />
      <Tile icon={<CircleCheck style={{ color: 'var(--st-done)' }} />} label={L('हल हुईं', 'Resolved')} value={num(d.resolved)} v={d.resolved}
        to="/staff/complaints?status=resolved"
        delta={`${d.resolvedPct}%${d.prevResolvedPct != null ? ` · ${prevText(p, L)} ${d.prevResolvedPct}%` : ''}`} />
      <Tile icon={<Timer />} label={L('हल होने में औसत', 'Average time to resolve')} value={d.avgDays != null ? d.avgDays.toFixed(1) : '—'}
        unit={d.avgDays != null ? L('दिन', 'days') : undefined}
        delta={d.prevAvgDays != null ? L(`${prevText(p, L)} ${d.prevAvgDays.toFixed(1)} दिन`, `${prevText(p, L)} ${d.prevAvgDays.toFixed(1)} days`) : '—'} />
      <Tile icon={<TriangleAlert style={{ color: 'var(--terracotta-600)' }} />} label={L('7 दिन से खुली', 'Open over 7 days')} value={num(d.old.length)} v={d.old.length}
        warn={d.old.length > 0} to="/staff/dashboard/complaints#dc-old" delta={d.old.length ? L('नीचे सूची देखें', 'See the list below') : L('कोई नहीं', 'None')} />
    </section>
  );
}

/** Complaints received each month. */
export function ComplaintMonths({ d }: { d: ComplaintDash }) {
  const L = useL();
  const { lang } = useLang();
  const months = d.range.months;
  const first = new Date(months[0].start);
  const last = new Date(months[months.length - 1].start);
  const span = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long' });
  return (
    <div className="card">
      <div className="bold">{L('हर माह आई शिकायतें', 'Complaints received each month')}</div>
      <div className="subtle" style={{ marginBottom: 10 }}>
        {`${span.format(first)}–${span.format(last)} ${last.getFullYear()}`} · {L(`${span.format(last)} अभी जारी`, `${span.format(last)} still running`)}
      </div>
      <ColChart id="dc-months" label={L('हर माह आई शिकायतें', 'Complaints each month')} hi={months.length - 1}
        items={months.map((m, i) => ({ label: monthShort(new Date(m.start), lang), value: d.monthly[i], title: `${monthShort(new Date(m.start), lang)}: ${d.monthly[i]}` }))} />
    </div>
  );
}

/** Complaints per ward in the period; the busiest ward is the darker bar. */
export function ComplaintWards({ d, p }: { d: ComplaintDash; p: Period }) {
  const L = useL();
  const top = d.byWard.indexOf(Math.max(...d.byWard));
  return (
    <div className="card">
      <div className="bold">{L('वार्ड अनुसार', 'By ward')}</div>
      <div className="subtle" style={{ marginBottom: 10 }}>
        {periodText(p, L)}{d.received ? L(` · सबसे ज़्यादा वार्ड ${top + 1} में`, ` · most in ward ${top + 1}`) : ''}
      </div>
      <ColChart id="dc-wards" label={L('वार्ड अनुसार शिकायतें', 'Complaints by ward')} hi={top} height={120}
        items={d.byWard.map((n, i) => ({ label: String(i + 1), value: n, title: L(`वार्ड ${i + 1}: ${n}`, `Ward ${i + 1}: ${n}`) }))} />
      <div className="xs muted" style={{ textAlign: 'center', marginTop: 2 }}>{L('वार्ड नंबर', 'Ward number')}</div>
    </div>
  );
}

/** Complaints by type (and, on the full dashboard, by status). */
export function ComplaintTypes({ d, statuses }: { d: ComplaintDash; statuses?: boolean }) {
  const L = useL();
  const { t } = useLang();
  return (
    <div className="card">
      <div className="bold" style={{ marginBottom: 12 }}>{L('प्रकार अनुसार', 'By type')}</div>
      <HBars id="dc-types" rows={d.byType.map((r) => ({ key: r.c, label: t(`cf.cat.${r.c}`), value: r.n }))}
        empty={L('इस अवधि में कोई शिकायत नहीं।', 'No complaints in this period.')} />
      {statuses && (
        <div style={{ marginTop: 14 }} id="dc-status">
          {(['new', 'in_progress', 'resolved', 'rejected'] as const).map((s) => (
            <div key={s} className="row-between" style={{ padding: '9px 0', borderTop: '1px solid var(--line-2)' }} data-s={s}>
              <StatusBadge status={s} />
              <span className="bold">{num(s === 'in_progress' ? d.byStatus.in_progress + d.byStatus.assigned : d.byStatus[s])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Complaints() {
  const L = useL();
  const { t } = useLang();
  const me = useMe();
  const pradhan = isPradhan(me);
  const [p, setP] = useState<Period>('month');
  const d = useComplaintDash(p);
  const [allOld, setAllOld] = useState(false);

  // Members with few complaints fold into one row, as in the design.
  const top = d.members.slice(0, SHOWN);
  const rest = d.members.slice(SHOWN);
  const restRow: MemberRow | null = rest.length ? {
    uid: 'rest', name: L(`और ${rest.length} सदस्य`, `${rest.length} more members`),
    assigned: rest.reduce((s, m) => s + m.assigned, 0), resolved: rest.reduce((s, m) => s + m.resolved, 0),
    avgDays: null, old: rest.reduce((s, m) => s + m.old, 0),
  } : null;
  const oldShown = allOld ? d.old : d.old.slice(0, 6);

  return (
    <>
      <DashTabs />
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="chips" id="dc-period">
          {(['month', '3m', 'fy'] as const).map((k) => (
            <button key={k} data-p={k} className={`chip${p === k ? ' on' : ''}`} onClick={() => setP(k)}>{periodText(k, L)}</button>
          ))}
        </div>
        <Link className="btn btn-outline btn-sm" to="/staff/report"><FileDown />{L('ग्राम सभा रिपोर्ट', 'Gram Sabha report')}</Link>
      </div>

      {d.error && <div className="alert" role="alert" style={{ marginBottom: 16 }}><div className="small">{L('आंकड़े नहीं आ सके, फिर कोशिश करें', 'Could not load the figures, try again')}</div></div>}
      {d.loading && !d.received && !d.error ? <Loading /> : (
        <>
          <ComplaintTiles d={d} p={p} />
          <section className="dash2" style={{ marginBottom: 20 }}>
            <div className="stack"><ComplaintMonths d={d} /><ComplaintWards d={d} p={p} /></div>
            <ComplaintTypes d={d} statuses />
          </section>

          <section className="dash2">
            <div>
              <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('कौन कितनी हल कर रहा', 'Who is resolving how many')}</h2><span className="subtle">{periodText(p, L)}</span></div>
              {d.members.length ? (
                <div className="table-wrap">
                  <table className="table" id="dc-members">
                    <thead><tr>
                      <th>{L('सदस्य', 'Member')}</th><th className="num">{L('सौंपी', 'Assigned')}</th><th className="num">{L('हल', 'Resolved')}</th>
                      <th className="num">{L('औसत दिन', 'Avg days')}</th><th className="num">{L('7+ दिन खुली', 'Open 7+ days')}</th>
                    </tr></thead>
                    <tbody>
                      {[...top, ...(restRow ? [restRow] : [])].map((m) => (
                        <tr key={m.uid} data-uid={m.uid}>
                          <td className="semi">{m.name}</td>
                          <td className="num">{num(m.assigned)}</td>
                          <td className="num">{num(m.resolved)}</td>
                          <td className="num">{m.avgDays != null ? m.avgDays.toFixed(1) : '—'}</td>
                          <td className="num" style={m.old >= 2 ? { color: 'var(--terracotta-600)', fontWeight: 700 } : undefined}>{num(m.old)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="card subtle">{L('इस अवधि में किसी को शिकायत नहीं सौंपी गई।', 'No complaints were assigned in this period.')}</div>}
              {d.byStatus.new > 0 && <p className="subtle xs" style={{ marginTop: 8 }}>{L(`${d.byStatus.new} शिकायतें अभी किसी को नहीं सौंपी गईं।`, `${d.byStatus.new} complaints are not assigned yet.`)}</p>}
            </div>

            <div id="dc-old">
              <div className="section-title">
                <h2 style={{ fontSize: 18 }}>{L('7 दिन से ज़्यादा खुली', 'Open more than 7 days')}</h2>
                {d.old.length > 6 && <button className="link-btn small semi" style={{ color: 'var(--green-700)' }} onClick={() => setAllOld(!allOld)}>{allOld ? L('कम दिखाएं', 'Show fewer') : L(`सभी ${d.old.length}`, `All ${d.old.length}`)} <ChevronRight className="i-inline" /></button>}
              </div>
              {d.old.length ? (
                <div className="list">
                  {oldShown.map((r) => {
                    const open = !r.anonymous || pradhan;
                    const days = Math.floor((Date.now() - r.createdAt) / DAY);
                    const body = (
                      <>
                        <span className="ico sm red">{categoryIcon(r.category)}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="small semi">{r.number} · {t(`cf.cat.${r.category}`)}</div>
                          <div className="xs muted">
                            {L(`वार्ड ${r.ward} · ${days} दिन`, `Ward ${r.ward} · ${days} days`)} · {r.assigneeName ?? L('किसी को नहीं सौंपी', 'not assigned')}
                            {r.anonymous && <> · <Lock className="i-inline" /> {L('गुप्त', 'anonymous')}</>}
                          </div>
                        </div>
                        {open && <ChevronRight style={{ color: 'var(--ink-3)' }} />}
                      </>
                    );
                    return open
                      ? <Link key={r.number} className="li tap" style={{ alignItems: 'center', color: 'inherit' }} to={`/staff/complaints/${r.number}`} data-n={r.number}>{body}</Link>
                      : <div key={r.number} className="li" style={{ alignItems: 'center' }} data-n={r.number}>{body}</div>;
                  })}
                </div>
              ) : <div className="card subtle">{L('कोई शिकायत 7 दिन से ज़्यादा खुली नहीं है।', 'No complaint has been open for more than 7 days.')}</div>}
            </div>
          </section>
        </>
      )}
    </>
  );
}

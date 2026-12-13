// Dashboard (design/prototype/admin-dashboard.html): counts, complaints by ward and by type,
// newest complaints, the box and (for the Pradhan) recent activity. All from live data.
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Archive, ChevronRight, CircleCheck, Clock, FileDown, History, Inbox, Loader, LockOpen, Lock, Plus,
} from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { useBox } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { longDate, relDay, timeOfDay } from '../../lib/format';
import { categoryIcon } from '../../components/complaint';
import { can, isPradhan, useMe } from '../auth';
import { useActivity, useComplaints, useSession } from '../data';
import { useL } from '../l';
import { Loading, StatusBadge } from '../ui';
import DashTabs from '../DashTabs';
import type { Complaint } from '../types';

const CATS = ['water', 'streetlight', 'drain', 'sanitation', 'road', 'electricity', 'other'] as const;
const DAY = 86_400_000;

export default function Dashboard() {
  const L = useL();
  const { t, lang } = useLang();
  usePageTitle(L('डैशबोर्ड', 'Dashboard'));
  const me = useMe();
  const pradhan = isPradhan(me);
  const complaints = useComplaints(me);
  const box = useBox().data;
  const session = useSession(box?.sessionId);
  const [months, setMonths] = useState<1 | 3>(1);

  const stats = useMemo(() => {
    const list = complaints.data;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const resolvedThisMonth = list.filter((c) => c.status === 'resolved' && (c.resolution?.at?.toMillis() ?? 0) >= monthStart);
    const avgDays = resolvedThisMonth.length
      ? resolvedThisMonth.reduce((s, c) => s + ((c.resolution!.at.toMillis() - c.createdAt.toMillis()) / DAY), 0) / resolvedThisMonth.length
      : null;
    return {
      fresh: list.filter((c) => c.status === 'new').length,
      freshToday: list.filter((c) => c.status === 'new' && (c.createdAt?.toMillis() ?? Date.now()) >= todayStart).length,
      working: list.filter((c) => c.status === 'assigned' || c.status === 'in_progress').length,
      resolved: resolvedThisMonth.length,
      avgDays,
      today: list.filter((c) => (c.createdAt?.toMillis() ?? Date.now()) >= todayStart).length,
    };
  }, [complaints.data]);

  const period = useMemo(() => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1).getTime();
    return complaints.data.filter((c) => (c.createdAt?.toMillis() ?? Date.now()) >= from);
  }, [complaints.data, months]);

  if (complaints.loading && !complaints.data.length) return <><DashTabs /><Loading /></>;

  const latest = complaints.data.filter((c) => c.status === 'new').slice(0, 5);
  const shownLatest = latest.length ? latest : complaints.data.slice(0, 5);
  const firstName = me.name.split(' ')[0];

  return (
    <>
      <DashTabs />
      <div className="row-between wrap" style={{ marginBottom: 20, gap: 12 }}>
        <div>
          <div className="bold" style={{ fontSize: 20 }}>{L(`नमस्ते, ${firstName} जी 🙏`, `Namaste, ${firstName} ji 🙏`)}</div>
          <div className="subtle">
            {longDate(new Date(), lang, true)} · {box?.isOpen ? L('शिकायत पेटी खुली है', 'complaint box is open') : L('शिकायत पेटी बंद है', 'complaint box is closed')}
            {' · '}{L(`आज ${stats.today} नई शिकायतें आईं`, `${stats.today} new complaints today`)}
          </div>
        </div>
        <div className="row" style={{ gap: 10 }}>
          {can(me, 'reports.view') && <Link className="btn btn-outline btn-sm" to="/staff/report"><FileDown />{L('ग्राम सभा रिपोर्ट', 'Gram Sabha report')}</Link>}
          {can(me, 'notices.post') && <Link className="btn btn-primary btn-sm" to="/staff/notices/new"><Plus />{L('नई सूचना', 'New notice')}</Link>}
        </div>
      </div>

      <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }}>
        <Stat icon={<Clock style={{ color: 'var(--st-pending)' }} />} label={L('असाइन होना बाकी', 'Not assigned yet')} num={stats.fresh}
          delta={L(`आज ${stats.freshToday} आईं`, `${stats.freshToday} came in today`)} to="/staff/complaints?status=new" />
        <Stat icon={<Loader style={{ color: 'var(--st-progress)' }} />} label={L('प्रगति पर', 'In progress')} num={stats.working}
          delta={L('सदस्यों को सौंपी गईं', 'Assigned to members')} to="/staff/complaints?status=open" />
        <Stat icon={<CircleCheck style={{ color: 'var(--st-done)' }} />} label={L('इस माह हल', 'Resolved this month')} num={stats.resolved}
          delta={stats.avgDays != null ? L(`औसत समय ${stats.avgDays.toFixed(1)} दिन`, `Average ${stats.avgDays.toFixed(1)} days`) : '—'} to="/staff/complaints?status=resolved" />
        <Stat icon={<Inbox />} label={L('कुल शिकायतें', 'All complaints')} num={complaints.data.length}
          delta={session.data ? L(`इस बार पेटी में ${session.data.counts.total}`, `${session.data.counts.total} in this box opening`) : L('सभी समय', 'All time')} to="/staff/complaints" />
      </section>

      <section className="dash2" style={{ marginBottom: 20 }}>
        <WardChart list={period} months={months} setMonths={setMonths} />
        <div className="card">
          <div className="bold" style={{ marginBottom: 4 }}>{L('शिकायतें — प्रकार अनुसार', 'Complaints by type')}</div>
          <div className="subtle" style={{ marginBottom: 14 }}>{months === 1 ? L('इस माह', 'This month') : L('पिछले 3 माह', 'Last 3 months')}</div>
          <CategoryBars list={period} label={(c) => t(`cf.cat.${c}`)} />
        </div>
      </section>

      <section className="dash2">
        <div>
          <div className="section-title">
            <h2 style={{ fontSize: 18 }}>{latest.length ? L('नई शिकायतें', 'New complaints') : L('हाल की शिकायतें', 'Recent complaints')}</h2>
            <Link to="/staff/complaints">{L('सभी देखें', 'See all')} <ChevronRight /></Link>
          </div>
          {shownLatest.length ? (
            <div className="list">
              {shownLatest.map((c) => (
                <Link key={c.id} className="li" to={`/staff/complaints/${c.number}`}>
                  <span className="ico sm">{categoryIcon(c.category)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="title small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>
                    <div className="meta"><span>{c.number}</span><span>{L(`वार्ड ${c.ward}`, `Ward ${c.ward}`)}</span><span>{relDay(c.createdAt, lang, t, true)}</span></div>
                  </div>
                  <StatusBadge status={c.status} />
                </Link>
              ))}
            </div>
          ) : <div className="card subtle">{L('अभी कोई शिकायत नहीं।', 'No complaints yet.')}</div>}
        </div>

        <div className="stack">
          <div className="card" style={{ borderColor: box?.isOpen ? 'var(--green-200)' : undefined }}>
            <div className="row-between">
              <div className="row"><span className="ico sm" style={box?.isOpen ? { background: 'var(--green-600)', color: '#fff' } : undefined}><Archive /></span><div className="bold">{L('शिकायत पेटी', 'Complaint box')}</div></div>
              {box?.isOpen
                ? <span className="badge st-done"><LockOpen />{L('खुली है', 'Open')}</span>
                : <span className="badge" style={{ background: 'var(--line-2)', color: 'var(--ink-2)' }}><Lock />{L('बंद है', 'Closed')}</span>}
            </div>
            <div className="subtle" style={{ marginTop: 8 }}>
              {box?.isOpen && box.openedAt
                ? L(`${relDay(box.openedAt, lang, t, true)} ${box.openedBy?.name ?? ''} ने खोली`, `Opened ${relDay(box.openedAt, lang, t, true)} by ${box.openedBy?.name ?? ''}`)
                : box?.lastClosedAt ? L(`पिछली बार ${relDay(box.lastClosedAt, lang, t, true)} बंद हुई`, `Last closed ${relDay(box.lastClosedAt, lang, t, true)}`) : ''}
            </div>
            {box?.isOpen && session.data && (
              <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginTop: 12, textAlign: 'center' }}>
                <div className="card flat" style={{ padding: 10 }}><div className="bold" style={{ fontSize: 22 }}>{session.data.counts.total}</div><div className="xs muted">{L('शिकायतें', 'complaints')}</div></div>
                <div className="card flat" style={{ padding: 10 }}><div className="bold" style={{ fontSize: 22 }}>{session.data.counts.anonymous}</div><div className="xs muted">{L('गुप्त', 'anonymous')}</div></div>
                <div className="card flat" style={{ padding: 10 }}><div className="bold" style={{ fontSize: 22 }}>{box.closesAt ? timeOfDay(box.closesAt, lang) : '—'}</div><div className="xs muted">{L('तक खुली', 'open until')}</div></div>
              </div>
            )}
            {can(me, 'box.control') && (
              <Link className="btn btn-outline btn-sm btn-block" style={{ marginTop: 12 }} to="/staff/box">
                {box?.isOpen ? <><Lock />{L('प्रबंधन / बंद करें', 'Manage / close')}</> : <><LockOpen />{L('पेटी खोलें', 'Open the box')}</>}
              </Link>
            )}
          </div>
          {pradhan && <RecentActivity />}
        </div>
      </section>
    </>
  );
}

function Stat({ icon, label, num, delta, to }: { icon: ReactNode; label: string; num: number; delta: string; to: string }) {
  return (
    <Link className="card stat card-link" to={to} style={{ display: 'block' }}>
      <div className="label">{icon}{label}</div>
      <div className="num">{num.toLocaleString('en-IN')}</div>
      <div className="delta">{delta}</div>
    </Link>
  );
}

function WardChart({ list, months, setMonths }: { list: Complaint[]; months: 1 | 3; setMonths: (m: 1 | 3) => void }) {
  const L = useL();
  const wards = Array.from({ length: Math.max(11, ...list.map((c) => c.ward)) }, (_, i) => i + 1);
  const counts = wards.map((w) => list.filter((c) => c.ward === w).length);
  const max = Math.max(1, ...counts);
  const top = counts.indexOf(Math.max(...counts));
  const H = 150;
  const step = Math.max(1, Math.ceil(max / 2));
  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 4 }}>
        <div className="bold">{L('शिकायतें — वार्ड अनुसार', 'Complaints by ward')}</div>
        <div className="chips">
          <button className={`chip${months === 1 ? ' on' : ''}`} style={{ padding: '3px 12px', fontSize: 13 }} onClick={() => setMonths(1)}>{L('इस माह', 'This month')}</button>
          <button className={`chip${months === 3 ? ' on' : ''}`} style={{ padding: '3px 12px', fontSize: 13 }} onClick={() => setMonths(3)}>{L('3 माह', '3 months')}</button>
        </div>
      </div>
      <div className="subtle" style={{ marginBottom: 8 }}>
        {L(`कुल ${list.length}`, `Total ${list.length}`)}{list.length ? L(` · सबसे ज़्यादा वार्ड ${top + 1} में`, ` · most in ward ${top + 1}`) : ''}
      </div>
      <div className="cols" style={{ height: H + 20 }} role="img" aria-label={wards.map((w, i) => `${L('वार्ड', 'Ward')} ${w}: ${counts[i]}`).join(', ')}>
        {[step, step * 2].filter((v) => v <= max).map((v) => (
          <span key={v} className="gridline" style={{ bottom: (v / max) * H }}><span className="xs muted" style={{ position: 'absolute', left: 0, transform: 'translateY(-100%)' }}>{v}</span></span>
        ))}
        {wards.map((w, i) => (
          <div key={w} className={`c${i === top && counts[i] ? ' hi' : ''}`} title={`${L('वार्ड', 'Ward')} ${w}: ${counts[i]}`}>
            <span className="val">{counts[i] || ''}</span>
            <i style={{ height: Math.max(counts[i] ? 4 : 0, (counts[i] / max) * H) }} />
          </div>
        ))}
      </div>
      <div className="cols-x">{wards.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="xs muted" style={{ textAlign: 'center', marginTop: 2 }}>{L('वार्ड नंबर', 'Ward number')}</div>
    </div>
  );
}

function CategoryBars({ list, label }: { list: Complaint[]; label: (c: string) => string }) {
  const L = useL();
  const rows = CATS.map((c) => ({ c, n: list.filter((x) => x.category === c).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  if (!rows.length) return <div className="subtle">{L('इस अवधि में कोई शिकायत नहीं।', 'No complaints in this period.')}</div>;
  const max = rows[0].n;
  return (
    <div className="bars">
      {rows.map((r, i) => (
        <div key={r.c} className="bar-row" style={{ gridTemplateColumns: '110px 1fr 30px' }} title={`${label(r.c)}: ${r.n}`}>
          <span className="lbl" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label(r.c)}</span>
          <span className="track"><span className={`fill${i === 0 ? ' hi' : ''}`} style={{ width: `${(r.n / max) * 100}%` }} /></span>
          <span className="v">{r.n}</span>
        </div>
      ))}
    </div>
  );
}

function RecentActivity() {
  const L = useL();
  const { t, lang } = useLang();
  const act = useActivity(5);
  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="bold">{L('हाल की गतिविधि', 'Recent activity')}</div>
        <Link className="small semi" style={{ color: 'var(--green-700)' }} to="/staff/activity">{L('पूरा लॉग', 'Full log')}</Link>
      </div>
      <div className="stack" style={{ gap: 10 }}>
        {act.data.map((a) => (
          <div key={a.id} className="row small" style={{ alignItems: 'flex-start', gap: 10 }}>
            <span className="ico sm" style={{ width: 30, height: 30 }}><History /></span>
            <div><b>{a.actor.name}</b> — {a.summary}<div className="xs muted">{relDay(a.at, lang, t, true)}</div></div>
          </div>
        ))}
        {!act.loading && !act.data.length && <div className="subtle">{L('अभी कोई गतिविधि नहीं।', 'No activity yet.')}</div>}
      </div>
    </div>
  );
}

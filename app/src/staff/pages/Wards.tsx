// Wards (design/prototype/admin-wards.html): one card per ward with survey progress, families,
// people, BPL/AAY, open complaints, running works and scheme gaps. Panchayat only.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, ClipboardCheck, Hammer, House, HousePlus, Inbox, Lock, Map as MapIcon, Search, SearchCheck, UsersRound } from 'lucide-react';
import { useVillage, useWorks } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { currentFY, num } from '../../lib/format';
import { can, useMe } from '../auth';
import { useComplaints, useMembers } from '../data';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import { pct, POOR, useVillageStats, useWards, villageTotal, type WardStats } from '../family';

type Filter = 'all' | 'survey' | 'complaints';

export default function Wards() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('वार्ड', 'Wards'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return <WardList />;
}

export const poorOf = (s: WardStats | undefined) => POOR.reduce((t, r) => t + (s?.ration?.[r] ?? 0), 0);

function WardList() {
  const L = useL();
  const me = useMe();
  const village = useVillage().data;
  const wards = useWards();
  const stats = useVillageStats();
  const members = useMembers().data;
  const complaints = useComplaints(me, 500).data;
  const works = useWorks(currentFY()).data;
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');

  const count = village?.wardCount ?? 11;
  const rows = useMemo(() => Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const w = wards.data.find((x) => x.id === String(n));
    const s = stats.data?.w?.[String(n)] as WardStats | undefined;
    const member = members.find((m) => m.role === 'ward' && m.ward === n && m.active);
    const open = complaints.filter((c) => c.ward === n && ['new', 'assigned', 'in_progress'].includes(c.status)).length;
    const running = works.filter((x) => x.status === 'ongoing' && x.wards.includes(n)).length;
    const families = w?.records.families ?? 0;
    const surveyed = s?.fam ?? 0;
    return { n, w, s, member, open, running, families, surveyed, survey: pct(surveyed, families) };
  }), [count, wards.data, stats.data, members, complaints, works]);

  const total = villageTotal(stats.data);
  const recFamilies = rows.reduce((t, r) => t + r.families, 0);
  const recPeople = rows.reduce((t, r) => t + (r.w?.records.population ?? 0), 0);
  const withMember = rows.filter((r) => r.member).length;

  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) => !needle || String(r.n) === needle || r.w?.areas.toLowerCase().includes(needle) || r.member?.name.toLowerCase().includes(needle))
    .sort((a, b) => (filter === 'survey' ? a.survey - b.survey : filter === 'complaints' ? b.open - a.open : 0) || a.n - b.n);

  if ((wards.loading && !wards.data.length) || (stats.loading && !stats.data)) return <Loading />;
  return (
    <>
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="internal" style={{ flex: 1, minWidth: 260 }}><Lock />{L('केवल पंचायत के लिए · ग्रामवासी यह जानकारी नहीं देख सकते', 'Panchayat only · villagers cannot see this')}</div>
        <Link className="btn btn-primary" to="/staff/families/new"><HousePlus />{L('परिवार जोड़ें', 'Add family')}</Link>
      </div>

      <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="wd-stats">
        <div className="card stat"><div className="label"><MapIcon />{L('वार्ड', 'Wards')}</div><div className="num">{count}</div>
          <div className="delta">{withMember === count ? L('सभी में वार्ड पंच नियुक्त', 'Every ward has a member') : L(`${withMember} में वार्ड पंच`, `${withMember} with a ward member`)}</div></div>
        <div className="card stat"><div className="label"><House />{L('परिवार', 'Families')}</div><div className="num" data-v={recFamilies}>{num(recFamilies)}</div>
          <div className="delta">{L('पंचायत रिकॉर्ड के अनुसार', 'as per panchayat records')}</div></div>
        <div className="card stat"><div className="label"><ClipboardCheck />{L('सर्वे हो चुका', 'Surveyed')}</div><div className="num" data-v={total.fam ?? 0}>{num(total.fam ?? 0)}</div>
          <div className="delta">{pct(total.fam ?? 0, recFamilies)}% · {L(`बाकी ${num(Math.max(0, recFamilies - (total.fam ?? 0)))} परिवार`, `${num(Math.max(0, recFamilies - (total.fam ?? 0)))} families left`)}</div></div>
        <div className="card stat"><div className="label"><UsersRound />{L('जनसंख्या', 'Population')}</div><div className="num">{num(recPeople)}</div>
          <div className="delta">{L(`सर्वे में दर्ज ${num(total.ppl ?? 0)} लोग`, `${num(total.ppl ?? 0)} people in the survey`)}</div></div>
      </section>

      <div className="row-between wrap" style={{ gap: 10, marginBottom: 14 }}>
        <div className="chips">
          {([['all', L('सभी वार्ड', 'All wards')], ['survey', L('सर्वे बाकी ज़्यादा', 'Most survey left')], ['complaints', L('खुली शिकायतें', 'Open complaints')]] as const).map(([k, label]) => (
            <button key={k} className={`chip${filter === k ? ' on' : ''}`} data-filter={k} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <div className="input with-ic" style={{ width: 280, maxWidth: '100%' }}>
          <Search /><input type="search" id="wd-q" style={{ fontWeight: 500, fontSize: 15 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('मोहल्ला या वार्ड पंच खोजें…', 'Find an area or ward member…')} aria-label={L('खोजें', 'Search')} />
        </div>
      </div>

      <div className="wgrid" id="wd-grid">
        {shown.map((r) => {
          const gaps = r.s?.gapFam ?? 0;
          return (
            <Link key={r.n} className="card wcard card-link" to={`/staff/wards/${r.n}`} data-ward={r.n}>
              <div className="row" style={{ gap: 12 }}>
                <div className="wn">{r.n}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="bold">{L(`वार्ड ${r.n}`, `Ward ${r.n}`)}{r.member && <span className="xs muted"> · {r.member.name}</span>}</div>
                  <div className="xs muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.w?.areas || L('मोहल्ले नहीं जोड़े', 'No areas added')}</div>
                </div>
                <ChevronRight style={{ color: 'var(--ink-3)' }} />
              </div>
              <div className="nums">
                <div><b>{num(r.families)}</b><span>{L('परिवार', 'families')}</span></div>
                <div><b>{num(r.s?.ppl ?? 0)}</b><span>{L('लोग (सर्वे)', 'people (survey)')}</span></div>
                <div><b>{num(poorOf(r.s))}</b><span>BPL / AAY</span></div>
              </div>
              <div className="row-between xs" style={{ marginTop: 12 }}><span className="semi">{L(`सर्वे ${r.surveyed} / ${r.families}`, `Survey ${r.surveyed} / ${r.families}`)}</span><span className="muted">{r.survey}%</span></div>
              <div className={`progress${r.survey < 60 ? ' gold' : ''}`} style={{ marginTop: 4 }}><i style={{ width: `${Math.min(100, r.survey)}%` }} /></div>
              {(r.open > 0 || r.running > 0 || gaps > 0) && (
                <div className="flags">
                  {r.open > 0 && <span className="tag red"><Inbox />{L(`${r.open} खुली शिकायतें`, `${r.open} open complaints`)}</span>}
                  {r.running > 0 && <span className="tag blue-tag"><Hammer />{L(`${r.running} कार्य चालू`, `${r.running} works running`)}</span>}
                  {gaps > 0 && <span className="tag gold"><SearchCheck />{L(`${gaps} परिवारों में गैप`, `${gaps} families with gaps`)}</span>}
                </div>
              )}
            </Link>
          );
        })}
      </div>
      {!shown.length && <p className="subtle" style={{ marginTop: 12 }}>{L('कोई वार्ड नहीं मिला', 'No ward found')}</p>}
    </>
  );
}

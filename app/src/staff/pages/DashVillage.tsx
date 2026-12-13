// Village & families dashboard (design/prototype/admin-dash-village.html): survey progress,
// people, ration cards, facilities and a sortable ward table. Built from stats/village (kept by
// saveFamily) and the ward records; panchayat only.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, ClipboardCheck, Download, IdCard, Lock, UsersRound, Wheat } from 'lucide-react';
import { useVillage } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { num } from '../../lib/format';
import { downloadCsv } from '../../lib/share';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import DashTabs from '../DashTabs';
import {
  facilityText, gapOf, pct, POOR, rationText, RATIONS, useAddedSince, useVillageStats, useWards, villageTotal,
  type Facility, type WardStats,
} from '../family';

type Col = 'ward' | 'families' | 'survey' | 'poor' | 'nocard' | 'job' | 'notap';
const poorOf = (s: WardStats | undefined) => POOR.reduce((t, r) => t + (s?.ration?.[r] ?? 0), 0);

export default function DashVillage() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('गांव व परिवार', 'Village & families'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return <Village />;
}

/** Village totals for the tiles and the ration chart (this page and the summary page). */
export function useVillageSummary() {
  const village = useVillage().data;
  const wards = useWards();
  const stats = useVillageStats();
  const total = villageTotal(stats.data);
  const fam = total.fam ?? 0;
  const added = useAddedSince(7, stats.data ? fam : undefined);
  const count = village?.wardCount ?? 11;
  const records = Array.from({ length: count }, (_, k) => wards.data.find((w) => w.id === String(k + 1))?.records.families ?? 0).reduce((t, n) => t + n, 0);
  const ration = RATIONS.filter((r) => r !== 'none').map((r) => ({ r, n: total.ration?.[r] ?? 0 })).sort((a, b) => b.n - a.n);
  const noCard = total.ration?.none ?? 0;
  return {
    loading: (wards.loading && !wards.data.length) || (stats.loading && !stats.data),
    wards, stats, total, fam, added, count, records, poor: poorOf(total), job: total.job ?? 0,
    ration, noCard, rationMax: Math.max(1, noCard, ...ration.map((x) => x.n)),
  };
}
type VS = ReturnType<typeof useVillageSummary>;

/** Surveyed, people, BPL/AAY and job cards. */
export function VillageTiles({ v }: { v: VS }) {
  const L = useL();
  const { fam, records, added, total, poor, job } = v;
  return (
    <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="dv-stats">
      <div className="card stat">
        <div className="label"><ClipboardCheck />{L('सर्वे हो चुका', 'Surveyed')}</div>
        <div className="num" data-v={fam}>{num(fam)} <span className="small muted">/ {num(records)}</span></div>
        <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={pct(fam, records)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(100, pct(fam, records))}%` }} /></div>
        <div className="delta">{L(`${pct(fam, records)}% परिवार`, `${pct(fam, records)}% of families`)}{added != null && L(` · पिछले 7 दिन +${num(added)}`, ` · +${num(added)} in 7 days`)}</div>
      </div>
      <div className="card stat">
        <div className="label"><UsersRound />{L('दर्ज लोग', 'People recorded')}</div>
        <div className="num" data-v={total.ppl ?? 0}>{num(total.ppl ?? 0)}</div>
        <div className="delta">{L(`पुरुष ${num(total.male ?? 0)} · महिला ${num(total.female ?? 0)}`, `Men ${num(total.male ?? 0)} · women ${num(total.female ?? 0)}`)}</div>
      </div>
      <div className="card stat">
        <div className="label"><Wheat />{L('BPL / AAY / राज्य BPL', 'BPL / AAY / State BPL')}</div>
        <div className="num" data-v={poor}>{num(poor)}</div>
        <div className="delta">{L(`सर्वे हुए परिवारों का ${pct(poor, fam)}%`, `${pct(poor, fam)}% of surveyed families`)}</div>
      </div>
      <div className="card stat">
        <div className="label"><IdCard />{L('मनरेगा जॉब कार्ड', 'MGNREGA job cards')}</div>
        <div className="num" data-v={job}>{num(job)}</div>
        <div className="delta">{L(`${pct(job, fam)}% परिवार`, `${pct(job, fam)}% of families`)}{job ? L(` · औसत ${Math.round((total.jobDays ?? 0) / job)} दिन काम`, ` · ${Math.round((total.jobDays ?? 0) / job)} days of work on average`) : ''}</div>
      </div>
    </section>
  );
}

/** Ration cards by category, with the families that have none. */
export function RationCard({ v }: { v: VS }) {
  const L = useL();
  const { ration, rationMax, noCard } = v;
  return (
    <div className="card" id="dv-ration">
      <div className="row-between" style={{ marginBottom: 10 }}><div className="bold">{L('राशन कार्ड — श्रेणी अनुसार', 'Ration cards by category')}</div><span className="subtle">{L('परिवार', 'families')}</span></div>
      {ration.map(({ r, n }) => (
        <div key={r} className="meter-row" data-r={r} title={`${rationText(r, L)}: ${n}`}>
          <span className="l">{rationText(r, L)}</span>
          <div className="progress"><i style={{ width: `${(n / rationMax) * 100}%` }} /></div>
          <span className="v">{num(n)}</span>
        </div>
      ))}
      <div className="meter-row" data-r="none" title={`${rationText('none', L)}: ${noCard}`}>
        <Link className="l semi" style={{ color: 'var(--terracotta-600)' }} to="/staff/dashboard/gaps?gap=card">{L('कोई कार्ड नहीं →', 'No card →')}</Link>
        <div className="progress"><i style={{ width: `${(noCard / rationMax) * 100}%`, background: 'var(--terracotta-600)' }} /></div>
        <span className="v" style={{ color: 'var(--terracotta-600)' }}>{num(noCard)}</span>
      </div>
    </div>
  );
}

function Village() {
  const L = useL();
  const v = useVillageSummary();
  const { wards, stats, total, fam, count, records, poor, job, noCard } = v;
  const [sort, setSort] = useState<{ col: Col; desc: boolean }>({ col: 'ward', desc: false });

  const rows = useMemo(() => Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const s = stats.data?.w?.[String(n)] as WardStats | undefined;
    const families = wards.data.find((w) => w.id === String(n))?.records.families ?? 0;
    const surveyed = s?.fam ?? 0;
    return {
      ward: n, families, surveyed, survey: pct(surveyed, families),
      poor: poorOf(s), nocard: s?.ration?.none ?? 0, job: s?.job ?? 0, notap: gapOf(s, 'tap'),
    };
  }), [count, stats.data, wards.data]);

  if (v.loading) return <><DashTabs /><Loading /></>;

  const kutcha = (total.house?.kutcha ?? 0) + (total.house?.pmay ?? 0);
  const has = [
    ...(['power', 'toilet', 'lpg'] as Facility[]).map((k) => ({ k, label: facilityText(k, L), n: total.has?.[k] ?? 0 })),
    { k: 'pakka', label: L('पक्का मकान', 'Pucca house'), n: total.house?.pakka ?? 0 },
    { k: 'tap', label: facilityText('tap', L), n: total.has?.tap ?? 0 },
  ].sort((a, b) => b.n - a.n);
  const worst = (col: 'nocard' | 'notap') => Math.max(...rows.map((r) => r[col]));
  const lowest = rows.filter((r) => r.families).sort((a, b) => a.survey - b.survey)[0];

  const shown = rows.slice().sort((a, b) => (a[sort.col] - b[sort.col]) * (sort.desc ? -1 : 1) || a.ward - b.ward);
  const sortBy = (col: Col) => setSort((s) => (s.col === col ? { col, desc: !s.desc } : { col, desc: col !== 'ward' }));
  const cols: { col: Col; label: string; numeric: boolean }[] = [
    { col: 'ward', label: L('वार्ड', 'Ward'), numeric: false },
    { col: 'families', label: L('परिवार', 'Families'), numeric: true },
    { col: 'survey', label: L('सर्वे', 'Surveyed'), numeric: false },
    { col: 'poor', label: 'BPL/AAY', numeric: true },
    { col: 'nocard', label: L('कार्ड नहीं', 'No card'), numeric: true },
    { col: 'job', label: L('जॉब कार्ड', 'Job card'), numeric: true },
    { col: 'notap', label: L('नल नहीं', 'No tap'), numeric: true },
  ];

  function csv() {
    downloadCsv('gaon-ward-anusar.csv', [
      [L('वार्ड', 'Ward'), L('परिवार (रिकॉर्ड)', 'Families (records)'), L('सर्वे हुए', 'Surveyed'), L('सर्वे %', 'Surveyed %'), 'BPL/AAY/State BPL', L('राशन कार्ड नहीं', 'No ration card'), L('जॉब कार्ड', 'Job card'), L('नल नहीं', 'No tap')],
      ...rows.map((r) => [r.ward, r.families, r.surveyed, r.survey, r.poor, r.nocard, r.job, r.notap]),
      [L('कुल', 'Total'), records, fam, pct(fam, records), poor, noCard, job, gapOf(total, 'tap')],
    ]);
  }

  return (
    <>
      <DashTabs />
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="internal" style={{ flex: 1, minWidth: 260 }}><Lock />{L(`केवल पंचायत के लिए · आंकड़े सर्वे हो चुके ${num(fam)} परिवारों से`, `Panchayat only · figures from the ${num(fam)} families surveyed`)}</div>
        <button className="btn btn-outline btn-sm" onClick={csv} data-csv><Download />CSV</button>
      </div>

      <VillageTiles v={v} />

      <section className="vd2">
        <RationCard v={v} />
        <div className="card" id="dv-has">
          <div className="row-between" style={{ marginBottom: 10 }}><div className="bold">{L('सुविधाएं — कितने परिवारों के पास', 'Facilities: families that have them')}</div><span className="subtle">{L('परिवार · %', 'families · %')}</span></div>
          {has.map((h) => (
            <div key={h.k} className="meter-row" data-k={h.k} title={`${h.label}: ${h.n} (${pct(h.n, fam)}%)`}>
              <span className="l">{h.label}</span>
              <div className="progress"><i style={{ width: `${pct(h.n, fam)}%` }} /></div>
              <span className="v">{num(h.n)} · {pct(h.n, fam)}%</span>
            </div>
          ))}
          <div className="xs muted" style={{ marginTop: 8 }}>
            {L(`कच्चे मकान ${num(kutcha)} में से ${num(total.house?.pmay ?? 0)} को PM आवास स्वीकृत`, `${num(total.house?.pmay ?? 0)} of ${num(kutcha)} kutcha houses have PM Awas sanctioned`)}
          </div>
        </div>
      </section>

      <section>
        <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('वार्ड अनुसार', 'By ward')}</h2><span className="subtle">{L('कॉलम पर टैप करके क्रम बदलें', 'Tap a column to sort')}</span></div>
        <div className="table-wrap">
          <table className="table" id="dv-table">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c.col} className={c.numeric ? 'num' : undefined} aria-sort={sort.col === c.col ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                    <button className="th-sort" data-col={c.col} onClick={() => sortBy(c.col)}>
                      {c.label}{sort.col === c.col && (sort.desc ? <ArrowDown /> : <ArrowUp />)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.ward} data-ward={r.ward}>
                  <td style={{ whiteSpace: 'nowrap' }}><Link className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/wards/${r.ward}`}>{L(`वार्ड ${r.ward}`, `Ward ${r.ward}`)}</Link></td>
                  <td className="num">{num(r.families)}</td>
                  <td><div className="cov"><div className="progress"><i style={{ width: `${Math.min(100, r.survey)}%`, background: r.survey < 50 ? 'var(--st-pending)' : undefined }} /></div><span className="xs semi">{r.survey}%</span></div></td>
                  <td className="num">{num(r.poor)}</td>
                  <td className={`num${r.nocard && r.nocard === worst('nocard') ? ' worst' : ''}`}>{num(r.nocard)}</td>
                  <td className="num">{num(r.job)}</td>
                  <td className={`num${r.notap && r.notap === worst('notap') ? ' worst' : ''}`}>{num(r.notap)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td>{L('कुल', 'Total')}</td><td className="num">{num(records)}</td><td>{num(fam)} · {pct(fam, records)}%</td><td className="num">{num(poor)}</td><td className="num">{num(noCard)}</td><td className="num">{num(job)}</td><td className="num">{num(gapOf(total, 'tap'))}</td></tr>
            </tfoot>
          </table>
        </div>
        {lowest && (
          <p className="subtle xs" style={{ marginTop: 10 }}>
            {L(`वार्ड ${lowest.ward} का सर्वे सबसे कम (${lowest.survey}%)। सर्वे पूरा होने तक प्रतिशत बदलते रहेंगे।`, `Ward ${lowest.ward} has the lowest survey (${lowest.survey}%). Percentages will change until the survey is complete.`)}
          </p>
        )}
      </section>
    </>
  );
}

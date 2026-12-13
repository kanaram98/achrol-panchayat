// Gram Sabha report (design/prototype/admin-report.html): complaints in a period by status, ward and
// type, the year's works and recent polls, on one printable page. Complaint rows come from the
// complaintReport function (counts include anonymous ones; no names, numbers or descriptions).
import { useEffect, useMemo, useState } from 'react';
import { Check, EyeOff, FileDown, Printer, RefreshCw, Sheet } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePollResults, usePolls, useNotices, useTeam, useVillage, useWorks } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { currentFY, longDate, money, num, timeOfDay } from '../../lib/format';
import { downloadCsv } from '../../lib/share';
import { complaintReport, reasonOf, type ReportRow } from '../../lib/callables';
import { useErrText } from '../../components/complaint';
import type { Poll } from '../../types';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission, useStatusText } from '../ui';
import { dateInput } from '../util';

const DAY = 86_400_000;
const MAX_DAYS = 400;
const CATS = ['water', 'streetlight', 'drain', 'sanitation', 'road', 'electricity', 'other'] as const;
type Preset = 'month' | 'sabha' | 'fy' | 'custom';
type Part = 'wards' | 'types' | 'works' | 'polls' | 'list';

const startOfDay = (v: string) => new Date(`${v}T00:00:00`);
const isOpen = (s: ReportRow['status']) => s === 'new' || s === 'assigned' || s === 'in_progress';
const dash = (n: number) => (n ? String(n) : '–');

export default function Report() {
  const L = useL();
  usePageTitle(L('ग्राम सभा रिपोर्ट', 'Gram Sabha report'));
  const me = useMe();
  if (!can(me, 'reports.view')) return <NoPermission />;
  return <ReportPage />;
}

function ReportPage() {
  const L = useL();
  const { t, tr, lang } = useLang();
  const toast = useToast();
  const errText = useErrText();
  const statusText = useStatusText();
  const village = useVillage().data;
  const team = useTeam().data;
  const notices = useNotices(50).data;

  // Gram Sabha meetings from published notices: the last one held and the next one coming.
  const { lastSabha, nextSabha } = useMemo(() => {
    const now = Date.now();
    const dates = notices.filter((n) => n.category === 'gramsabha' && n.event?.at).map((n) => n.event!.at.toDate());
    const past = dates.filter((d) => d.getTime() < now).sort((a, b) => b.getTime() - a.getTime());
    const next = dates.filter((d) => d.getTime() >= now).sort((a, b) => a.getTime() - b.getTime());
    return { lastSabha: past[0] ?? null, nextSabha: next[0] ?? null };
  }, [notices]);

  const today = dateInput(new Date());
  const presetRange = (p: Preset): [string, string] | null => {
    const now = new Date();
    if (p === 'month') return [dateInput(new Date(now.getFullYear(), now.getMonth(), 1)), today];
    if (p === 'fy') return [`${currentFY(now).slice(0, 4)}-04-01`, today];
    if (p === 'sabha') return lastSabha ? [dateInput(lastSabha), today] : null;
    return null;
  };
  const [preset, setPreset] = useState<Preset>('month');
  const [[from, to], setRange] = useState<[string, string]>(() => presetRange('month')!);
  const choose = (p: Preset) => { const r = presetRange(p); if (r) { setPreset(p); setRange(r); } };
  const setFrom = (v: string) => { setPreset('custom'); setRange([v, to]); };
  const setTo = (v: string) => { setPreset('custom'); setRange([from, v]); };

  const [parts, setParts] = useState<Record<Part, boolean>>({ wards: true, types: true, works: true, polls: true, list: false });
  const toggle = (p: Part) => setParts((s) => ({ ...s, [p]: !s[p] }));

  // Period check, then fetch the rows.
  const fromMs = from ? startOfDay(from).getTime() : NaN;
  const toMs = to ? startOfDay(to).getTime() + DAY : NaN;
  const rangeError = !from || !to || Number.isNaN(fromMs) || Number.isNaN(toMs)
    ? L('दोनों तारीखें चुनें', 'Choose both dates')
    : fromMs >= toMs ? L('"से" की तारीख "तक" से पहले होनी चाहिए', '"From" must be before "to"')
      : toMs - fromMs > MAX_DAYS * DAY ? L(`अवधि ${MAX_DAYS} दिन से ज़्यादा नहीं हो सकती`, `The period can be at most ${MAX_DAYS} days`)
        : '';
  const [data, setData] = useState<{ key: string; rows: ReportRow[]; truncated: boolean } | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const key = `${fromMs}-${toMs}-${reload}`;
  useEffect(() => {
    if (rangeError) return;
    let live = true;
    setError('');
    complaintReport({ from: fromMs, to: toMs })
      .then((r) => { if (live) setData({ key, ...r }); })
      .catch((e) => { if (live) setError(errText(reasonOf(e))); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, rangeError]);
  const rows = data?.rows ?? [];
  const loading = !rangeError && !error && data?.key !== key;

  const stats = useMemo(() => {
    const resolved = rows.filter((r) => r.status === 'resolved');
    const timed = resolved.filter((r) => r.resolvedAt);
    return {
      total: rows.length,
      resolved: resolved.length,
      working: rows.filter((r) => r.status === 'assigned' || r.status === 'in_progress').length,
      fresh: rows.filter((r) => r.status === 'new').length,
      rejected: rows.filter((r) => r.status === 'rejected').length,
      avgDays: timed.length ? timed.reduce((s, r) => s + (r.resolvedAt! - r.createdAt) / DAY, 0) / timed.length : null,
      reasons: [...new Set(rows.map((r) => r.rejectReason?.trim()).filter(Boolean) as string[])].slice(0, 3),
    };
  }, [rows]);

  const wardCount = Math.max(village?.wardCount ?? 11, ...rows.map((r) => r.ward));
  const wardRows = useMemo(() => Array.from({ length: wardCount }, (_, i) => {
    const w = i + 1;
    const list = rows.filter((r) => r.ward === w);
    const panch = team.find((m) => m.group === 'ward' && m.ward === w);
    return {
      w, panch: panch ? tr(panch.name) : '—', total: list.length,
      resolved: list.filter((r) => r.status === 'resolved').length,
      open: list.filter((r) => isOpen(r.status)).length,
      rejected: list.filter((r) => r.status === 'rejected').length,
    };
  }), [rows, team, wardCount, tr]);

  const catRows = CATS.map((c) => ({ c, n: rows.filter((r) => r.category === c).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const catName = (c: string) => t(`cf.cat.${c}`);

  // Works of the financial year the period ends in; polls open in the period.
  const fy = currentFY(to ? startOfDay(to) : new Date());
  const works = useWorks(fy).data;
  const polls = usePolls().data.filter((p) => p.status === 'open' || (p.closesAt?.toMillis() ?? 0) >= fromMs);
  const workState = (w: (typeof works)[number]) =>
    w.status === 'completed' ? L('पूर्ण', 'Done') : w.status === 'planned' ? L('स्वीकृत', 'Sanctioned') : `${w.progress}%`;

  const periodText = from && to ? `${longDate(startOfDay(from), lang)} – ${longDate(startOfDay(to), lang)}` : '';
  const villageName = tr(village?.name) || L('ग्राम पंचायत अचरोल', 'Gram Panchayat Achrol');
  const place = village ? `${L('जिला', 'District')} ${tr(village.district)}, ${tr(village.state)}` : '';
  const now = new Date();

  const fileBase = `gram-sabha-report-${from}-${to}`;
  const print = (pdf: boolean) => {
    const title = document.title;
    document.title = fileBase;   // the name "Save as PDF" suggests
    window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
    if (pdf) toast(L('प्रिंट विंडो में "PDF के रूप में सेव करें" चुनें', 'Choose "Save as PDF" in the print window'));
    window.print();
  };
  const csv = () => {
    const out: (string | number)[][] = [
      [`${villageName} — ${L('शिकायत व कार्य रिपोर्ट', 'complaints and works report')}`],
      [L('अवधि', 'Period'), periodText],
      [],
      [L('कुल शिकायतें', 'All complaints'), stats.total], [L('हल हुईं', 'Resolved'), stats.resolved],
      [L('काम चल रहा', 'In progress'), stats.working], [L('सौंपना बाकी', 'Not assigned'), stats.fresh], [L('अस्वीकार', 'Rejected'), stats.rejected],
      [],
      [L('वार्ड', 'Ward'), L('वार्ड पंच', 'Ward member'), L('कुल', 'Total'), L('हल', 'Resolved'), L('चालू', 'Open'), L('अस्वीकार', 'Rejected')],
      ...wardRows.map((r) => [r.w, r.panch, r.total, r.resolved, r.open, r.rejected]),
      [],
      [L('प्रकार', 'Type'), L('शिकायतें', 'Complaints')],
      ...catRows.map((r) => [catName(r.c), r.n]),
      [],
      [L('शिकायत नंबर', 'Complaint no.'), L('तारीख', 'Date'), L('वार्ड', 'Ward'), L('प्रकार', 'Type'), L('स्थिति', 'Status')],
      ...rows.map((r) => [r.number, dateInput(new Date(r.createdAt)), r.ward, catName(r.category), statusText(r.status)]),
    ];
    downloadCsv(`${fileBase}.csv`, out);
  };

  const presets: { p: Preset; label: string; title?: string }[] = [
    { p: 'month', label: L('इस माह', 'This month') },
    { p: 'sabha', label: L('पिछली ग्राम सभा से', 'Since last Gram Sabha'), title: lastSabha ? longDate(lastSabha, lang) : L('कोई पिछली ग्राम सभा सूचना नहीं मिली', 'No past Gram Sabha notice found') },
    { p: 'fy', label: L('यह वित्त वर्ष', 'This financial year') },
  ];
  const checks: { p: Part; label: string }[] = [
    { p: 'wards', label: L('शिकायतें — कुल व वार्ड अनुसार', 'Complaints — totals and by ward') },
    { p: 'types', label: L('शिकायतें — प्रकार अनुसार', 'Complaints — by type') },
    { p: 'works', label: L('विकास कार्यों की स्थिति', 'Status of development works') },
    { p: 'polls', label: L('मतदान के परिणाम', 'Poll results') },
    { p: 'list', label: L('हर शिकायत की सूची (नंबर, वार्ड, स्थिति)', 'List of every complaint (number, ward, status)') },
  ];
  const ready = !rangeError && !error && !loading;

  return (
    <div className="rp">
      <aside className="stack-l no-print rp-side">
        <div className="card">
          <div className="bold" style={{ marginBottom: 10 }}>{L('किस अवधि की रिपोर्ट?', 'Report for which period?')}</div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {presets.map(({ p, label, title }) => (
              <button key={p} className={`chip${preset === p ? ' on' : ''}`} onClick={() => choose(p)}
                disabled={p === 'sabha' && !lastSabha} title={title}>{label}</button>
            ))}
          </div>
          <div className="grid rp-dates">
            <label className="field" style={{ margin: 0 }}><span className="lbl">{L('से', 'From')}</span>
              <input id="rp-from" className="input small" style={{ width: '100%', minWidth: 0 }} type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="field" style={{ margin: 0 }}><span className="lbl">{L('तक', 'To')}</span>
              <input id="rp-to" className="input small" style={{ width: '100%', minWidth: 0 }} type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          {rangeError && <p className="err-text" id="rp-err" style={{ marginTop: 8 }}>{rangeError}</p>}
        </div>
        <div className="card">
          <div className="bold" style={{ marginBottom: 4 }}>{L('रिपोर्ट में शामिल करें', 'Include in the report')}</div>
          {checks.map(({ p, label }) => (
            <button key={p} type="button" className={`check${parts[p] ? ' on' : ''}`} role="checkbox" aria-checked={parts[p]} data-part={p} onClick={() => toggle(p)}>
              <span className="bx">{parts[p] && <Check />}</span>{label}
            </button>
          ))}
        </div>
        <div className="grid" style={{ gap: 10 }}>
          <button className="btn btn-primary btn-block" disabled={!ready} onClick={() => print(true)}><FileDown />{L('PDF डाउनलोड', 'Download PDF')}</button>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-outline" disabled={!ready} onClick={() => print(false)}><Printer />{L('प्रिंट', 'Print')}</button>
            <button className="btn btn-outline" id="rp-csv" disabled={!ready} onClick={csv}><Sheet />CSV</button>
          </div>
        </div>
        <p className="xs muted row" style={{ gap: 6, alignItems: 'flex-start' }}>
          <EyeOff style={{ width: 14, flex: 'none', marginTop: 2 }} />
          {L('रिपोर्ट में किसी शिकायतकर्ता का नाम या मोबाइल नंबर नहीं आता — इसे ग्राम सभा में सबके सामने पढ़ा जा सकता है।',
            'The report never shows a complainant’s name or mobile number — it can be read out to everyone at the Gram Sabha.')}
        </p>
      </aside>

      <article className="paper" id="rp-paper">
        <div className="phead">
          <div className="xs muted">{villageName}{place ? ` · ${place}` : ''}</div>
          <div className="t">{L('शिकायत व कार्य रिपोर्ट', 'Complaints and works report')}</div>
          <div className="small" style={{ color: 'var(--ink-2)' }}>
            {nextSabha ? `${L('ग्राम सभा', 'Gram Sabha')}, ${longDate(nextSabha, lang)} · ` : ''}{L('अवधि', 'Period')} {periodText}
          </div>
        </div>

        {rangeError ? <p className="subtle" style={{ marginTop: 20 }}>{rangeError}</p>
          : error ? (
            <div className="row" style={{ marginTop: 20, gap: 12 }}>
              <p className="err-text">{error}</p>
              <button className="btn btn-outline btn-sm" onClick={() => setReload((n) => n + 1)}><RefreshCw />{L('फिर कोशिश करें', 'Try again')}</button>
            </div>
          ) : loading ? <Loading /> : (
            <>
              {data?.truncated && <p className="xs" style={{ color: 'var(--terracotta-600)', marginTop: 12 }}>{L('बहुत ज़्यादा शिकायतें — केवल पहली 5,000 गिनी गईं। छोटी अवधि चुनें।', 'Too many complaints — only the first 5,000 are counted. Choose a shorter period.')}</p>}

              {parts.wards && (
                <>
                  <h3>{L('शिकायतें — एक नज़र में', 'Complaints at a glance')}</h3>
                  <div className="pstats" id="rp-stats">
                    <div><b>{num(stats.total)}</b><span>{L('कुल शिकायतें', 'All complaints')}</span></div>
                    <div><b>{num(stats.resolved)}</b><span>{L('हल हुईं', 'Resolved')}</span></div>
                    <div><b>{num(stats.working)}</b><span>{L('काम चल रहा', 'In progress')}</span></div>
                    <div><b>{num(stats.fresh)}</b><span>{L('सौंपना बाकी', 'Not assigned')}</span></div>
                    <div><b>{num(stats.rejected)}</b><span>{L('अस्वीकार', 'Rejected')}{stats.reasons.length ? '*' : ''}</span></div>
                  </div>
                  <p className="xs muted" style={{ marginTop: 8 }}>
                    {stats.avgDays != null ? L(`हल होने में औसत समय ${stats.avgDays.toFixed(1)} दिन`, `Average time to resolve ${stats.avgDays.toFixed(1)} days`) : L('इस अवधि की कोई शिकायत अभी हल नहीं हुई', 'No complaint from this period is resolved yet')}
                    {stats.reasons.length ? ` · * ${L('अस्वीकार के कारण', 'Reasons for rejection')}: ${stats.reasons.join('; ')}` : ''}
                  </p>

                  <h3>{L('वार्ड अनुसार', 'By ward')}</h3>
                  <div className="table-wrap" style={{ boxShadow: 'none' }}>
                    <table className="table" id="rp-wards">
                      <thead><tr><th>{L('वार्ड', 'Ward')}</th><th>{L('वार्ड पंच', 'Ward member')}</th><th className="num">{L('कुल', 'Total')}</th><th className="num">{L('हल', 'Resolved')}</th><th className="num">{L('चालू', 'Open')}</th><th className="num">{L('अस्वीकार', 'Rejected')}</th></tr></thead>
                      <tbody>
                        {wardRows.map((r) => (
                          <tr key={r.w}><td>{r.w}</td><td>{r.panch}</td><td className="num">{r.total}</td><td className="num">{r.resolved}</td><td className="num">{r.open}</td><td className="num">{dash(r.rejected)}</td></tr>
                        ))}
                      </tbody>
                      <tfoot><tr><td colSpan={2}>{L('कुल', 'Total')}</td><td className="num">{stats.total}</td><td className="num">{stats.resolved}</td><td className="num">{stats.working + stats.fresh}</td><td className="num">{stats.rejected}</td></tr></tfoot>
                    </table>
                  </div>
                </>
              )}

              {parts.types && (
                <>
                  <h3>{L('प्रकार अनुसार', 'By type')}</h3>
                  {catRows.length ? (
                    <div className="bars" id="rp-types">
                      {catRows.map((r, i) => (
                        <div key={r.c} className="bar-row" title={`${catName(r.c)}: ${r.n}`}>
                          <span className="lbl" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{catName(r.c)}</span>
                          <span className="track"><span className={`fill${i === 0 ? ' hi' : ''}`} style={{ width: `${(r.n / catRows[0].n) * 100}%` }} /></span>
                          <span className="v">{r.n}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="small muted">{L('इस अवधि में कोई शिकायत नहीं।', 'No complaints in this period.')}</p>}
                </>
              )}

              {parts.works && (
                <>
                  <h3>{L(`विकास कार्यों की स्थिति · ${fy}`, `Development works · ${fy}`)}</h3>
                  {works.length ? (
                    <div className="table-wrap" style={{ boxShadow: 'none' }}>
                      <table className="table" id="rp-works">
                        <thead><tr><th>{L('कार्य', 'Work')}</th><th>{L('वार्ड', 'Ward')}</th><th className="num">{L('लागत', 'Cost')}</th><th className="num">{L('प्रगति', 'Progress')}</th></tr></thead>
                        <tbody>
                          {works.map((w) => (
                            <tr key={w.id}><td>{tr(w.title)}</td><td>{w.wards.length ? [...w.wards].sort((a, b) => a - b).join(', ') : L('सभी', 'All')}</td><td className="num">{money(w.sanctionedAmount, lang)}</td><td className="num">{workState(w)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="small muted">{L(`वर्ष ${fy} का कोई कार्य दर्ज नहीं।`, `No works recorded for ${fy}.`)}</p>}
                </>
              )}

              {parts.polls && (
                <>
                  <h3>{L('मतदान के परिणाम', 'Poll results')}</h3>
                  {polls.length ? <div id="rp-polls">{polls.map((p) => <PollLine key={p.id} p={p} />)}</div>
                    : <p className="small muted">{L('इस अवधि में कोई मतदान नहीं।', 'No polls in this period.')}</p>}
                </>
              )}

              {parts.list && (
                <>
                  <h3>{L('शिकायतों की सूची', 'List of complaints')}</h3>
                  {rows.length ? (
                    <div className="table-wrap" style={{ boxShadow: 'none' }}>
                      <table className="table" id="rp-list">
                        <thead><tr><th>{L('नंबर', 'Number')}</th><th>{L('तारीख', 'Date')}</th><th>{L('वार्ड', 'Ward')}</th><th>{L('प्रकार', 'Type')}</th><th>{L('स्थिति', 'Status')}</th></tr></thead>
                        <tbody>
                          {rows.map((r) => (
                            <tr key={r.number}><td style={{ whiteSpace: 'nowrap' }}>{r.number}</td><td style={{ whiteSpace: 'nowrap' }}>{longDate(new Date(r.createdAt), lang)}</td><td>{r.ward}</td><td>{catName(r.category)}</td><td>{statusText(r.status)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="small muted">{L('इस अवधि में कोई शिकायत नहीं।', 'No complaints in this period.')}</p>}
                </>
              )}

              <div className="sign"><div>{L('सरपंच (प्रधान)', 'Sarpanch (Pradhan)')}</div><div>{L('ग्राम विकास अधिकारी', 'Village Development Officer')}</div></div>
              <p className="xs muted" style={{ marginTop: 20, textAlign: 'center' }}>
                {L('ई-पंचायत अचरोल से बनाई गई', 'Made with e-Panchayat Achrol')} · {longDate(now, lang)}, {timeOfDay(now, lang)}
                {' · '}{L('इसमें किसी शिकायतकर्ता का नाम या नंबर नहीं है', 'It contains no complainant’s name or number')}
              </p>
            </>
          )}
      </article>
    </div>
  );
}

function PollLine({ p }: { p: Poll }) {
  const L = useL();
  const { tr, lang } = useLang();
  const res = usePollResults(p.id).data;
  const total = res?.total ?? 0;
  const opts = p.options.map((o) => ({ label: tr(o.label), n: res?.counts[o.id] ?? 0 })).sort((a, b) => b.n - a.n);
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <p className="small" style={{ lineHeight: 1.7, marginTop: 8 }}>
      <b>{tr(p.question)}</b>
      {p.status === 'open' ? (
        <> — {L(`मतदान ${p.closesAt ? `${longDate(p.closesAt, lang)} तक ` : ''}चालू, अब तक ${num(total)} वोट`, `poll open${p.closesAt ? ` until ${longDate(p.closesAt, lang)}` : ''}, ${num(total)} votes so far`)}</>
      ) : (
        <>
          {' — '}{L(`${num(total)} वोट`, `${num(total)} votes`)}<br />
          {opts.map((o) => `${o.label} ${pct(o.n)}%`).join(' · ')}
          {p.outcome && <><br /><span style={{ color: 'var(--ink-2)' }}>{L('पंचायत का फैसला', 'Panchayat’s decision')}: {tr(p.outcome)}</span></>}
        </>
      )}
    </p>
  );
}

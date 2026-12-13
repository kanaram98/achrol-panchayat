// Scheme gaps dashboard (design/prototype/admin-dash-gaps.html): who is not getting which benefit,
// counted from the survey. Pick a tile, the list (people or families) shows below with the
// follow-up of each, which can be changed in place (setFollowUp). Panchayat only.
import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router';
import { Download, Info, MapPin, Printer, RefreshCw, UserRound } from 'lucide-react';
import { useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { longDate, num } from '../../lib/format';
import { downloadCsv } from '../../lib/share';
import { reasonOf, setFollowUp } from '../../lib/callables';
import { useLang } from '../../lib/i18n';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import DashTabs from '../DashTabs';
import {
  followClass, followSteps, followText, gapOf, gapRule, gapScheme, gapText, GAP_ORDER, isGapKey, isPersonGap, pct,
  useFamiliesWithGap, useVillageStats, useWards, villageTotal,
  type Family, type Follow, type GapKey, type WardStats,
} from '../family';

const PAGE = 50;

interface Row { key: string; f: Family; pid: string | null; name: string; age: number | null; follow: Follow }

export default function DashGaps() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('योजना गैप', 'Scheme gaps'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return <Gaps />;
}

function Gaps() {
  const L = useL();
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const stats = useVillageStats();
  const wards = useWards();
  const village = useVillage().data;
  const total = villageTotal(stats.data);
  const count = village?.wardCount ?? 11;

  const key: GapKey = isGapKey(params.get('gap')) ? params.get('gap') as GapKey : 'pension.old';
  const ward = Number(params.get('ward')) || 0;
  const step = (params.get('f') as Follow | 'all' | null) ?? 'all';
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [key, ward, step]);

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) { if (v == null) p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  };

  const families = useFamiliesWithGap(key);
  const all = useMemo<Row[]>(() => {
    const list = families.data.slice().sort((a, b) => a.ward - b.ward || a.houseKey.localeCompare(b.houseKey));
    if (isPersonGap(key)) {
      return list.flatMap((f) => f.gapPeople.filter((g) => g.kind === key)
        .map((g) => ({ key: `${f.id}/${g.pid}`, f, pid: g.pid, name: g.name, age: g.age, follow: g.follow })));
    }
    return list.map((f) => ({ key: f.id, f, pid: null, name: f.head, age: null, follow: f.follow[key] ?? 'none' }));
  }, [families.data, key]);
  const inWard = ward ? all.filter((r) => r.f.ward === ward) : all;
  const rows = step === 'all' ? inWard : inWard.filter((r) => r.follow === step);
  const shown = rows.slice(0, limit);

  // Print the whole list, not just the first page.
  useEffect(() => {
    const before = () => flushSync(() => setLimit(Infinity));
    const after = () => setLimit(PAGE);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  function print() {
    flushSync(() => setLimit(Infinity));
    window.print();
  }

  const tiles = GAP_ORDER.map((k) => ({ k, n: gapOf(total, k) })).filter((t) => t.k !== 'power' || t.n || key === 'power');
  const byWard = Array.from({ length: count }, (_, i) => ({ w: i + 1, n: gapOf(stats.data?.w?.[String(i + 1)] as WardStats | undefined, key) }))
    .sort((a, b) => b.n - a.n || a.w - b.w);
  const wardMax = Math.max(1, ...byWard.map((x) => x.n));
  const fam = total.fam ?? 0;
  const records = wards.data.reduce((t, w) => t + (w.records?.families ?? 0), 0);
  const person = isPersonGap(key);

  function csv() {
    const head = person
      ? [L('नाम', 'Name'), L('उम्र', 'Age'), L('वार्ड', 'Ward'), L('मकान', 'House'), L('मुखिया', 'Head of family'), L('फॉलो-अप', 'Follow-up')]
      : [L('मुखिया', 'Head of family'), L('वार्ड', 'Ward'), L('मकान', 'House'), L('मोहल्ला', 'Area'), L('सदस्य', 'Members'), L('फॉलो-अप', 'Follow-up')];
    downloadCsv(`yojana-gap-${key.replace('.', '-')}${ward ? `-ward-${ward}` : ''}.csv`, [
      head,
      ...rows.map((r) => (person
        ? [r.name, r.age ?? '', r.f.ward, r.f.house, r.f.head, followText(r.follow, L)]
        : [r.f.head, r.f.ward, r.f.house, r.f.mohalla ?? '', r.f.size, followText(r.follow, L)])),
    ]);
  }

  if (stats.loading && !stats.data) return <><DashTabs /><Loading /></>;
  const stepCount = (s: Follow) => inWard.filter((r) => r.follow === s).length;

  return (
    <>
      <DashTabs />
      <div style={{ marginBottom: 16 }} className="no-print">
        <div className="bold" style={{ fontSize: 19 }}>{L('किसे कौन-सा लाभ नहीं मिल रहा', 'Who is missing which benefit')}</div>
        <div className="subtle">{L('सर्वे के आधार पर अपने-आप गिना गया · कार्ड चुनें, सूची नीचे दिखेगी · ग्राम सभा या कैंप में काम आएगी', 'Counted from the survey · pick a card to see the list below · for the Gram Sabha or a camp')}</div>
      </div>

      <div className="gtiles no-print" id="gp-tiles">
        {tiles.map((t) => (
          <button key={t.k} className={`gtile${t.k === key ? ' on' : ''}`} data-gap={t.k} aria-pressed={t.k === key} onClick={() => set({ gap: t.k, f: null })}>
            <div className="n">{num(t.n)}</div>
            <div className="t">{gapText(t.k, L)}</div>
            <div className="s">{gapScheme(t.k, L)}</div>
          </button>
        ))}
      </div>

      <div className="gd">
        <section>
          <div className="print-only gp-print-head">
            <div className="bold" style={{ fontSize: 18 }}>{L('ग्राम पंचायत अचरोल — कैंप सूची', 'Gram Panchayat Achrol: camp list')}</div>
            <div className="small">{gapText(key, L)} · {ward ? L(`वार्ड ${ward}`, `Ward ${ward}`) : L('सभी वार्ड', 'All wards')} · {longDate(new Date(), lang)}</div>
          </div>
          <div className="section-title">
            <h2 style={{ fontSize: 18 }} id="gp-title">{gapText(key, L)} · {num(rows.length)}</h2>
            <span className="row no-print" style={{ gap: 8 }}>
              <button className="btn btn-outline btn-sm" onClick={print} disabled={!rows.length}><Printer />{L('कैंप सूची', 'Camp list')}</button>
              <button className="btn btn-outline btn-sm hide-m" onClick={csv} disabled={!rows.length} data-csv><Download />CSV</button>
            </span>
          </div>
          <div className="row wrap no-print" style={{ gap: 8, marginBottom: 12 }}>
            <div className="chips" style={{ flexWrap: 'wrap' }} id="gp-steps">
              <button className={`chip${step === 'all' ? ' on' : ''}`} data-f="all" onClick={() => set({ f: null })}>{L('सभी', 'All')} {num(inWard.length)}</button>
              {followSteps(key).map((s) => (
                <button key={s} className={`chip${step === s ? ' on' : ''}`} data-f={s} onClick={() => set({ f: s })}>{followText(s, L)} {num(stepCount(s))}</button>
              ))}
            </div>
            <label className="gp-ward">
              <MapPin />
              <select id="gp-ward" className="input sm" value={ward} onChange={(e) => set({ ward: e.target.value === '0' ? null : e.target.value })} aria-label={L('वार्ड चुनें', 'Choose ward')}>
                <option value={0}>{L('सभी वार्ड', 'All wards')}</option>
                {Array.from({ length: count }, (_, i) => <option key={i + 1} value={i + 1}>{L(`वार्ड ${i + 1}`, `Ward ${i + 1}`)}</option>)}
              </select>
            </label>
          </div>

          {families.loading && !families.data.length ? <Loading /> : rows.length ? (<>
            <div className="table-wrap hide-m">
              <table className="table" id="gp-table">
                <thead>
                  {person
                    ? <tr><th>{L('नाम', 'Name')}</th><th className="num">{L('उम्र', 'Age')}</th><th>{L('परिवार', 'Family')}</th><th>{L('फॉलो-अप', 'Follow-up')}</th></tr>
                    : <tr><th>{L('परिवार', 'Family')}</th><th>{L('मोहल्ला', 'Area')}</th><th className="num">{L('सदस्य', 'Members')}</th><th>{L('फॉलो-अप', 'Follow-up')}</th></tr>}
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.key} data-row={r.key}>
                      {person ? (
                        <>
                          <td className="semi">{r.name}</td>
                          <td className="num">{r.age}</td>
                          <td><FamilyLink f={r.f} /></td>
                        </>
                      ) : (
                        <>
                          <td><FamilyLink f={r.f} /></td>
                          <td className="small">{r.f.mohalla ?? '—'}</td>
                          <td className="num">{r.f.size}</td>
                        </>
                      )}
                      <td><FollowPick row={r} kind={key} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="list only-m" id="gp-list">
              {shown.map((r) => (
                <div key={r.key} className="li gp-li" data-row={r.key}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {person ? (
                      <>
                        <div className="title small">{r.name} <span className="muted">· {L(`${r.age} वर्ष`, `${r.age} yrs`)}</span></div>
                        <div className="meta"><FamilyLink f={r.f} /></div>
                      </>
                    ) : (
                      <>
                        <div className="title small"><FamilyLink f={r.f} /></div>
                        <div className="meta">{r.f.mohalla && <span>{r.f.mohalla}</span>}<span>{L(`${r.f.size} सदस्य`, `${r.f.size} members`)}</span></div>
                      </>
                    )}
                  </div>
                  <FollowPick row={r} kind={key} />
                </div>
              ))}
            </div>
          </>) : (
            <div className="card subtle" id="gp-empty">
              {all.length ? L('इस चुनाव में कोई नहीं।', 'No one for this choice.') : L('सर्वे में अभी ऐसा कोई नहीं मिला।', 'No one like this in the survey yet.')}
            </div>
          )}
          {rows.length > 0 && (
            <div className="row-between no-print" style={{ marginTop: 10 }}>
              <span className="subtle xs" id="gp-count">{L(`${num(shown.length)} / ${num(rows.length)} दिख रहे हैं`, `Showing ${num(shown.length)} of ${num(rows.length)}`)}</span>
              {shown.length < rows.length && <button className="btn btn-outline btn-sm" id="gp-more" onClick={() => setLimit((n) => n + PAGE)}>{L('और दिखाएं', 'Show more')}</button>}
            </div>
          )}
        </section>

        <aside className="stack-l no-print">
          <div className="card" id="gp-wards">
            <div className="row-between" style={{ marginBottom: 10 }}>
              <div className="bold">{L('वार्ड अनुसार', 'By ward')}</div>
              {ward > 0 && <button className="small semi linkish" onClick={() => set({ ward: null })}>{L('सभी वार्ड', 'All wards')}</button>}
            </div>
            <div className="bars">
              {byWard.map(({ w, n }, i) => (
                <button key={w} className={`bar-row bar-btn${ward === w ? ' on' : ''}`} data-ward={w} title={`${L('वार्ड', 'Ward')} ${w}: ${n}`} onClick={() => set({ ward: ward === w ? null : String(w) })}>
                  <span className="lbl">{L(`वार्ड ${w}`, `Ward ${w}`)}</span>
                  <span className="track"><span className={`fill${(ward ? ward === w : i === 0 && n > 0) ? ' hi' : ''}`} style={{ width: `${(n / wardMax) * 100}%` }} /></span>
                  <span className="v">{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="card flat">
            <div className="bold small" style={{ marginBottom: 6 }}>{L('यह गिनती कैसे बनती है', 'How this is counted')}</div>
            <ul className="checklist small">
              <li><UserRound /><span>{gapRule(key, L)}</span></li>
              <li><RefreshCw /><span>{L('लाभ मिलने पर परिवार में दर्ज करें, गिनती अपने-आप घटेगी। फॉलो-अप बदलने से गिनती नहीं बदलती।', 'Record the benefit in the family once it is received and the count drops by itself. Changing the follow-up does not change the count.')}</span></li>
              <li><Info /><span>{L(`केवल सर्वे हुए ${pct(fam, records)}% परिवार गिने गए हैं`, `Only the ${pct(fam, records)}% of families surveyed are counted`)}</span></li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}

function FamilyLink({ f }: { f: Family }) {
  return <Link className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/families/${f.id}`}>{f.house} {f.head}</Link>;
}

/** The follow-up of one row, changed in place. */
function FollowPick({ row, kind }: { row: Row; kind: GapKey }) {
  const L = useL();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const steps = followSteps(kind);
  async function change(follow: Follow) {
    setBusy(true);
    try {
      await setFollowUp({ id: row.f.id, kind, pid: row.pid, follow });
      toast(L(`${row.name} — ${followText(follow, L)}`, `${row.name}: ${followText(follow, L)}`));
    } catch (e) {
      toast(reasonOf(e) === 'gap-closed' ? L('यह गैप अब बंद है', 'This gap is already closed') : L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <select
      className={`yn yn-pick ${followClass(row.follow)}`} value={row.follow} disabled={busy}
      aria-label={L(`${row.name} का फॉलो-अप`, `Follow-up for ${row.name}`)}
      onChange={(e) => void change(e.target.value as Follow)}
    >
      {steps.map((s) => <option key={s} value={s}>{followText(s, L)}</option>)}
    </select>
  );
}

// Development works (design/prototype/admin-works.html): money and progress of every work of a
// year, hidden ones too, with filters. Perm works.manage (budget.manage may look).
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CircleCheck, EyeOff, IndianRupee, Loader, Plus, Search, Wallet } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { currentFY, recentFYs, shortDate } from '../../lib/format';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import { useVillage } from '../../lib/data';
import type { Fund, Work } from '../../types';
import {
  fundShort, FUNDS, isLate, lakh1, lakh2, needsAfterPhoto, stageBadge, stageText, useAllWorks,
} from '../works';

type Chip = 'all' | 'proposal' | 'sanctioned' | 'ongoing' | 'done' | 'late';
const PAGE = 20;
const inChip = (w: Work, c: Chip) => (c === 'all' ? true : c === 'late' ? isLate(w)
  : c === 'sanctioned' ? w.stage === 'sanctioned' || w.stage === 'order' : c === 'done' ? w.stage === 'done' || w.stage === 'paid' : w.stage === c);

export default function WorksAdmin() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('विकास कार्य', 'Development works'));
  if (!can(me, 'works.manage') && !can(me, 'budget.manage')) return <NoPermission />;
  return <List />;
}

function List() {
  const L = useL();
  const { lang } = useLang();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const fy = params.get('fy') ?? currentFY();
  const works = useAllWorks(fy);
  const wardCount = useVillage().data?.wardCount ?? 11;
  const [chip, setChip] = useState<Chip>('all');
  const [q, setQ] = useState('');
  const [ward, setWard] = useState(0);
  const [fund, setFund] = useState<Fund | ''>('');
  const [limit, setLimit] = useState(PAGE);
  const editor = can(me, 'works.manage');

  const list = works.data;
  const stats = useMemo(() => {
    const sanctioned = list.reduce((t, w) => t + w.sanctionedAmount, 0);
    const paid = list.reduce((t, w) => t + (w.spentAmount ?? 0), 0);
    return {
      sanctioned, paid,
      ongoing: list.filter((w) => w.stage === 'ongoing').length,
      late: list.filter((w) => isLate(w)).length,
      done: list.filter((w) => w.stage === 'done' || w.stage === 'paid').length,
      noAfter: list.filter(needsAfterPhoto).length,
    };
  }, [list]);

  const needle = q.trim().toLowerCase();
  const base = list.filter((w) => (!ward || w.wards.length === 0 || w.wards.includes(ward)) && (!fund || w.fund === fund)
    && (!needle || w.title.hi.toLowerCase().includes(needle) || (w.title.en ?? '').toLowerCase().includes(needle) || (w.sanctionNo ?? '').toLowerCase().includes(needle)));
  const shown = base.filter((w) => inChip(w, chip));
  const count = (c: Chip) => base.filter((w) => inChip(w, c)).length;
  const wardsText = (w: Work) => (w.wards.length ? w.wards.join(', ') : L('सभी', 'All'));
  const sub = (w: Work) => {
    if (isLate(w)) return <div className="xs late">{L(`${shortDate(w.endDate, lang)} तक पूरा होना था`, `Was due by ${shortDate(w.endDate, lang)}`)}</div>;
    if (needsAfterPhoto(w)) return <div className="xs muted">{L(`पूर्ण ${shortDate(w.endDate, lang)} · "बाद" फोटो नहीं`, `Done ${shortDate(w.endDate, lang)} · no "after" photo`)}</div>;
    if (w.stage === 'done' || w.stage === 'paid') return <div className="xs muted">{L(`पूर्ण ${shortDate(w.endDate, lang)}`, `Done ${shortDate(w.endDate, lang)}`)}</div>;
    return w.sanctionNo ? <div className="xs muted">{L(`स्वीकृति ${w.sanctionNo}`, `Sanction ${w.sanctionNo}`)}</div> : null;
  };
  const hidden = (w: Work) => !w.visible && <span className="tag grey" title={L('ग्रामवासियों से छिपा', 'Hidden from villagers')}><EyeOff className="i-inline" /> {L('छिपा', 'Hidden')}</span>;

  return (
    <>
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="chips" id="wk-fy">
          {recentFYs(3).map((y) => (
            <button key={y} className={`chip${fy === y ? ' on' : ''}`} onClick={() => { setParams(y === currentFY() ? {} : { fy: y }, { replace: true }); setLimit(PAGE); }}>{y}</button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {can(me, 'budget.manage') && <Link className="btn btn-outline btn-sm hide-m" to={`/staff/budget${fy === currentFY() ? '' : `?fy=${fy}`}`}><Wallet />{L('बजट', 'Budget')}</Link>}
          {editor && <Link className="btn btn-primary" to="/staff/works/new" id="wk-new"><Plus />{L('नया कार्य', 'New work')}</Link>}
        </div>
      </div>

      {works.loading && !list.length ? <Loading /> : (
        <>
          <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="wk-stats">
            <div className="card stat"><div className="label"><IndianRupee />{L('स्वीकृत राशि', 'Sanctioned')}</div>
              <div className="num" data-v={stats.sanctioned}>₹{lakh1(stats.sanctioned)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="delta">{L(`${list.length} कार्य`, `${list.length} works`)}</div></div>
            <div className="card stat"><div className="label"><Wallet />{L('भुगतान हुआ', 'Paid')}</div>
              <div className="num" data-v={stats.paid}>₹{lakh1(stats.paid)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="delta">{L(`स्वीकृत का ${stats.sanctioned ? Math.round((stats.paid / stats.sanctioned) * 100) : 0}%`, `${stats.sanctioned ? Math.round((stats.paid / stats.sanctioned) * 100) : 0}% of sanctioned`)}</div></div>
            <div className="card stat"><div className="label"><Loader style={{ color: 'var(--st-progress)' }} />{L('चालू', 'In progress')}</div>
              <div className="num" data-v={stats.ongoing}>{stats.ongoing}</div>
              <div className={`delta${stats.late ? ' late' : ''}`}>{stats.late ? L(`${stats.late} देरी से`, `${stats.late} running late`) : L('कोई देरी नहीं', 'none late')}</div></div>
            <div className="card stat"><div className="label"><CircleCheck style={{ color: 'var(--st-done)' }} />{L('पूर्ण', 'Completed')}</div>
              <div className="num" data-v={stats.done}>{stats.done}</div>
              <div className="delta">{stats.noAfter ? L(`${stats.noAfter} की "बाद" फोटो बाकी`, `${stats.noAfter} without an "after" photo`) : L('सबकी फोटो लगी हैं', 'all have photos')}</div></div>
          </section>

          <div className="wk-filters" style={{ marginBottom: 12 }}>
            <label className="input with-ic" style={{ minHeight: 48 }}>
              <Search />
              <input id="wk-q" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder={L('कार्य का नाम या स्वीकृति नंबर…', 'Work name or sanction number…')}
                style={{ border: 0, outline: 0, flex: 1, minWidth: 0, background: 'transparent', font: 'inherit', color: 'var(--ink)' }} />
            </label>
            <select id="wk-ward" className="input" style={{ minHeight: 48 }} value={ward} onChange={(e) => setWard(Number(e.target.value))} aria-label={L('वार्ड', 'Ward')}>
              <option value={0}>{L('सभी वार्ड', 'All wards')}</option>
              {Array.from({ length: wardCount }, (_, i) => <option key={i + 1} value={i + 1}>{L(`वार्ड ${i + 1}`, `Ward ${i + 1}`)}</option>)}
            </select>
            <select id="wk-fund" className="input" style={{ minHeight: 48 }} value={fund} onChange={(e) => setFund(e.target.value as Fund | '')} aria-label={L('फंड', 'Fund')}>
              <option value="">{L('सभी फंड', 'All funds')}</option>
              {FUNDS.map((f) => <option key={f} value={f}>{fundShort(f, L)}</option>)}
            </select>
          </div>
          <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 16 }} id="wk-chips">
            {(['all', 'proposal', 'sanctioned', 'ongoing', 'done'] as Chip[]).map((c) => (
              <button key={c} data-chip={c} className={`chip${chip === c ? ' on' : ''}`} onClick={() => { setChip(c); setLimit(PAGE); }}>
                {{ all: L('सभी', 'All'), proposal: L('प्रस्ताव', 'Proposal'), sanctioned: L('स्वीकृत', 'Sanctioned'), ongoing: L('प्रगति पर', 'In progress'), done: L('पूर्ण', 'Completed'), late: '' }[c]} {count(c)}
              </button>
            ))}
            <button data-chip="late" className={`chip${chip === 'late' ? ' on' : ''}`} style={chip === 'late' ? undefined : { borderColor: '#f0c4b6', color: 'var(--terracotta-600)' }} onClick={() => { setChip('late'); setLimit(PAGE); }}>
              {L('देरी से', 'Late')} {count('late')}
            </button>
          </div>

          {!shown.length ? (
            <div className="card subtle" id="wk-empty">{list.length ? L('इस चुनाव में कोई कार्य नहीं।', 'No works for this choice.') : L('इस वर्ष अभी कोई कार्य नहीं जोड़ा गया।', 'No works added for this year yet.')}</div>
          ) : (
            <>
              <div className="table-wrap hide-m">
                <table className="table" id="wk-table">
                  <thead><tr>
                    <th>{L('कार्य', 'Work')}</th><th>{L('वार्ड', 'Ward')}</th><th>{L('फंड', 'Fund')}</th><th className="num">{L('स्वीकृत', 'Sanctioned')}</th>
                    <th className="num">{L('भुगतान', 'Paid')}</th><th>{L('प्रगति', 'Progress')}</th><th>{L('स्थिति', 'Status')}</th><th>{L('अपडेट', 'Updated')}</th>
                  </tr></thead>
                  <tbody>
                    {shown.slice(0, limit).map((w) => (
                      <tr key={w.id} data-id={w.id}>
                        <td><Link className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/works/${w.id}`}>{w.title.hi}</Link> {hidden(w)}{sub(w)}</td>
                        <td>{wardsText(w)}</td>
                        <td>{fundShort(w.fund, L)}</td>
                        <td className="num">{lakh2(w.sanctionedAmount)}</td>
                        <td className="num">{lakh2(w.spentAmount ?? 0)}</td>
                        <td><div className="pg"><div className="progress"><i style={{ width: `${w.progress}%`, background: isLate(w) ? 'var(--terracotta-600)' : undefined }} /></div><span className="xs semi">{w.progress}%</span></div></td>
                        <td><span className={`badge ${stageBadge(w.stage)}`}>{stageText(w.stage, L)}</span></td>
                        <td className={`xs ${isLate(w) ? 'late' : 'muted'}`}>{shortDate(w.updatedAt, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid only-m" id="wk-cards">
                {shown.slice(0, limit).map((w) => (
                  <Link key={w.id} className="card work" to={`/staff/works/${w.id}`} data-id={w.id}>
                    <div className="row-between"><span className="tag">{w.wards.length ? L(`वार्ड ${w.wards.join(', ')}`, `Ward ${w.wards.join(', ')}`) : L('सभी वार्ड', 'All wards')}</span><span className={`badge ${stageBadge(w.stage)}`}>{stageText(w.stage, L)}</span></div>
                    <div className="bold" style={{ marginTop: 8 }}>{w.title.hi} {hidden(w)}</div>
                    <div className="meta2">
                      <span>{w.spentAmount ? `₹${lakh2(w.spentAmount)} / ${lakh2(w.sanctionedAmount)} ${L('लाख', 'lakh')}` : `₹${lakh2(w.sanctionedAmount)} ${L('लाख', 'lakh')}`}</span>
                      {isLate(w) ? <span className="late">{L('देरी से', 'Late')}</span> : <span>{fundShort(w.fund, L)}</span>}
                    </div>
                    {w.stage === 'ongoing' && <div className="pg" style={{ marginTop: 10 }}><div className="progress"><i style={{ width: `${w.progress}%`, background: isLate(w) ? 'var(--terracotta-600)' : undefined }} /></div><span className="small bold">{w.progress}%</span></div>}
                  </Link>
                ))}
              </div>
              <div className="row-between" style={{ marginTop: 10 }}>
                <span className="subtle xs" id="wk-count">{L(`${Math.min(limit, shown.length)} / ${shown.length} दिख रहे हैं · राशि ₹ लाख में`, `Showing ${Math.min(limit, shown.length)} of ${shown.length} · amounts in ₹ lakh`)}</span>
                {limit < shown.length && <button className="btn btn-outline btn-sm" onClick={() => setLimit((n) => n + PAGE)}>{L('और दिखाएं', 'Show more')}</button>}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

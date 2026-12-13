// Family register (design/prototype/admin-families.html): one ward at a time (or all), search,
// ration / job card / gap filters. Reads only the summary docs: no numbers, no member list.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUpDown, ChevronRight, CircleX, Download, HousePlus, IdCard, Lock, Search, SearchCheck, Check, X } from 'lucide-react';
import { useVillage } from '../../lib/data';
import { useLocalState, usePageTitle } from '../../lib/hooks';
import { downloadCsv } from '../../lib/share';
import { shortDate } from '../../lib/format';
import { useLang } from '../../lib/i18n';
import { can, useMe } from '../auth';
import { useL, type LFn } from '../l';
import { Loading, NoPermission } from '../ui';
import {
  FACILITIES, facilityText, houseText, rationShort, rationTag, RATIONS, useFamilies, type Family, type Ration,
} from '../family';

const PAGE = 60;
type Cat = 'all' | Ration | 'job' | 'gaps';

export default function Families() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('परिवार रजिस्टर', 'Family register'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return <Register />;
}

/** Facilities this family lacks, as short words. */
export function missing(f: Family, L: LFn): string[] {
  const out: string[] = [];
  if (f.houseType === 'kutcha') out.push(L('कच्चा मकान', 'kutcha house'));
  for (const k of FACILITIES) if (f[k] !== 'yes') out.push(k === 'tap' ? L('नल', 'tap') : k === 'lpg' ? 'LPG' : facilityText(k, L));
  return out;
}

function Register() {
  const L = useL();
  const { lang } = useLang();
  const village = useVillage().data;
  const [params, setParams] = useSearchParams();
  const [lastWard, setLastWard] = useLocalState<string>('achrol.families.ward', '1');
  const wardParam = params.get('ward') ?? lastWard;
  const ward: number | 'all' = wardParam === 'all' ? 'all' : Math.max(1, Number(wardParam) || 1);
  const cat = (params.get('gaps') === '1' ? 'gaps' : params.get('cat') ?? 'all') as Cat;
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'recent' | 'house'>('recent');
  const [max, setMax] = useState(PAGE);
  const live = useFamilies(ward);

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v == null || v === 'all' && k === 'cat') next.delete(k); else next.set(k, v);
    if (k === 'cat') next.delete('gaps');
    if (k === 'ward') { next.set('ward', v ?? '1'); setLastWard(v ?? '1'); }
    setParams(next, { replace: true });
    setMax(PAGE);
  };

  const needle = q.trim().toLowerCase();
  const searched = useMemo(() => live.data.filter((f) => !needle
    || f.head.toLowerCase().includes(needle) || f.house.includes(needle) || (f.mohalla ?? '').toLowerCase().includes(needle)), [live.data, needle]);
  const count = (c: Cat) => searched.filter((f) => matches(f, c)).length;
  const list = useMemo(() => searched.filter((f) => matches(f, cat)).sort((a, b) => (sort === 'recent'
    ? (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
    : a.ward - b.ward || a.houseKey.localeCompare(b.houseKey))), [searched, cat, sort]);
  const shown = list.slice(0, max);

  function csv() {
    downloadCsv(`parivar-register-${ward === 'all' ? 'sabhi' : `ward-${ward}`}.csv`, [
      ['वार्ड', 'मकान', 'मुखिया', 'मोहल्ला', 'सदस्य', 'राशन कार्ड', 'जॉब कार्ड', 'काम के दिन', 'मकान का प्रकार', 'शौचालय', 'नल', 'गैस', 'बिजली', 'गैप'],
      ...list.map((f) => [f.ward, f.house, f.head, f.mohalla ?? '', f.size, rationShort(f.ration, L), f.jobCard, f.jobDays ?? '', houseText(f.houseType, L),
        f.toilet, f.tap, f.lpg, f.power, f.gapCount]),
    ]);
  }

  const chips: [Cat, string, string?][] = [
    ['all', L('सभी', 'All')],
    ...RATIONS.filter((r) => r !== 'none').map((r) => [r, rationShort(r, L)] as [Cat, string]),
    ['none', L('राशन कार्ड नहीं', 'No ration card'), 'red'],
    ['job', L('जॉब कार्ड', 'Job card')],
    ['gaps', L('योजना गैप वाले', 'With scheme gaps'), 'red'],
  ];

  return (
    <>
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="internal" style={{ flex: 1, minWidth: 260 }}><Lock />{L('केवल पंचायत के लिए · आधार के केवल आख़िरी 4 अंक · परिवार खोलना गतिविधि लॉग में दर्ज होता है', 'Panchayat only · last 4 Aadhaar digits only · opening a family is logged')}</div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-outline btn-sm hide-m" onClick={csv} disabled={!list.length} data-csv><Download />CSV</button>
          <Link className="btn btn-primary" to={`/staff/families/new${ward !== 'all' ? `?ward=${ward}` : ''}`}><HousePlus />{L('परिवार जोड़ें', 'Add family')}</Link>
        </div>
      </div>

      <div className="fl-filters" style={{ marginBottom: 12 }}>
        <div className="input with-ic">
          <Search />
          <input type="search" id="fl-q" value={q} onChange={(e) => { setQ(e.target.value); setMax(PAGE); }} style={{ fontWeight: 500, fontSize: 15 }}
            placeholder={L('मुखिया का नाम, मकान नंबर या मोहल्ला…', 'Head of family, house number or area…')} aria-label={L('खोजें', 'Search')} />
        </div>
        <select className="input" id="fl-ward" value={String(ward)} onChange={(e) => set('ward', e.target.value)} aria-label={L('वार्ड', 'Ward')}>
          <option value="all">{L('सभी वार्ड', 'All wards')}</option>
          {Array.from({ length: village?.wardCount ?? 11 }, (_, i) => <option key={i} value={i + 1}>{L(`वार्ड ${i + 1}`, `Ward ${i + 1}`)}</option>)}
        </select>
        <button className="input row-between" id="fl-sort" onClick={() => setSort(sort === 'recent' ? 'house' : 'recent')}>
          <span>{sort === 'recent' ? L('हाल में बदले पहले', 'Recently changed first') : L('मकान नंबर से', 'By house number')}</span><ArrowUpDown />
        </button>
      </div>
      <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
        {chips.map(([k, label, tone]) => (
          <button key={k} className={`chip${cat === k ? ' on' : ''}`} data-cat={k} onClick={() => set('cat', k)}
            style={tone && cat !== k ? { borderColor: '#f0c4b6', color: 'var(--terracotta-600)' } : undefined}>
            {k === 'none' && <CircleX />}{k === 'job' && <IdCard />}{k === 'gaps' && <SearchCheck />}{label} {live.loading ? '' : count(k)}
          </button>
        ))}
      </div>

      {live.loading && !live.data.length ? <Loading /> : !list.length ? (
        <div className="card flat subtle" id="fl-empty">{live.data.length ? L('इन शर्तों पर कोई परिवार नहीं मिला', 'No family matches these filters') : L('इस वार्ड में अभी कोई परिवार दर्ज नहीं', 'No families recorded in this ward yet')}</div>
      ) : (
        <>
          <div className="table-wrap hide-m" id="fl-table">
            <table className="table">
              <thead><tr>
                <th>{L('मकान', 'House')}</th><th>{L('मुखिया', 'Head')}</th><th>{L('सदस्य', 'Members')}</th><th>{L('राशन कार्ड', 'Ration card')}</th>
                <th>{L('जॉब कार्ड', 'Job card')}</th><th>{L('सुविधाएं', 'Facilities')}</th><th>{L('गैप', 'Gaps')}</th><th>{L('अपडेट', 'Updated')}</th>
              </tr></thead>
              <tbody>
                {shown.map((f) => {
                  const miss = missing(f, L);
                  return (
                    <tr key={f.id} data-id={f.id}>
                      <td className="semi">{f.house}</td>
                      <td><Link className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/families/${f.id}`}>{f.head}</Link>{f.mohalla && <div className="xs muted">{f.mohalla}</div>}</td>
                      <td>{f.size}</td>
                      <td><span className={`tag ${rationTag(f.ration)}`}>{rationShort(f.ration, L)}</span></td>
                      <td>{f.jobCard === 'yes' ? <span className="yn y"><Check />{f.jobDays != null ? L(`${f.jobDays} दिन`, `${f.jobDays} days`) : L('है', 'yes')}</span>
                        : <span className="yn na">{f.jobCard === 'applied' ? L('आवेदन', 'applied') : L('नहीं', 'no')}</span>}</td>
                      <td>{miss.length ? <span className="yn n"><X />{miss.slice(0, 2).join(', ')}{miss.length > 2 ? ` +${miss.length - 2}` : ''}</span> : <span className="yn y"><Check />{L('सब', 'all')}</span>}</td>
                      <td className="semi" style={{ color: f.gapCount ? 'var(--terracotta-600)' : 'var(--ink-3)' }}>{f.gapCount || '–'}</td>
                      <td className="xs muted">{f.updatedAt ? shortDate(f.updatedAt, lang) : ''}{f.updatedBy ? ` · ${f.updatedBy.name.split(' ')[0]}` : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="list only-m" id="fl-list">
            {shown.map((f) => (
              <Link key={f.id} className="li" style={{ alignItems: 'center' }} to={`/staff/families/${f.id}`} data-id={f.id}>
                <span className="tag" style={{ minWidth: 58, justifyContent: 'center' }}>{f.house}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="semi">{f.head} <span className="xs muted">· {L(`${f.size} सदस्य`, `${f.size} members`)}</span></div>
                  <div className="row wrap xs" style={{ gap: 8, marginTop: 4 }}>
                    <span className={`tag ${rationTag(f.ration)}`}>{rationShort(f.ration, L)}</span>
                    {f.jobCard === 'yes' && <span className="muted">{L('जॉब कार्ड', 'job card')}</span>}
                    {f.gapCount > 0 && <span className="semi" style={{ color: 'var(--terracotta-600)' }}>{L(`${f.gapCount} गैप`, `${f.gapCount} gaps`)}</span>}
                  </div>
                </div>
                <ChevronRight style={{ color: 'var(--ink-3)' }} />
              </Link>
            ))}
          </div>
          <div className="row-between" style={{ marginTop: 10 }}>
            <span className="subtle xs" id="fl-count">{L(`${shown.length} / ${list.length} दिख रहे हैं`, `Showing ${shown.length} of ${list.length}`)}</span>
            {shown.length < list.length && <button className="btn btn-outline btn-sm" onClick={() => setMax(max + PAGE)} id="fl-more">{L('और दिखाएं', 'Show more')}</button>}
          </div>
        </>
      )}
    </>
  );
}

function matches(f: Family, c: Cat): boolean {
  if (c === 'all') return true;
  if (c === 'job') return f.jobCard === 'yes';
  if (c === 'gaps') return f.gapCount > 0;
  return f.ration === c;
}

// One ward (design/prototype/admin-ward-detail.html): member, survey numbers, ration cards,
// facilities coverage, families, ward facilities, open complaints and works. The ward facts
// (areas, record counts, facilities) are edited here; onWardsWritten logs the change.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft, ChevronRight, CircleCheck, House, HousePlus, IdCard, Lamp, Plus, Save, School, SearchCheck,
  SquarePen, Trash2, TriangleAlert, Users, Droplets, Baby, Building2, Container,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { useVillage, useWorks } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { currentFY, num } from '../../lib/format';
import { reasonOf } from '../../lib/callables';
import { Sheet } from '../../components/ui';
import { useLang } from '../../lib/i18n';
import { can, useMe } from '../auth';
import { useComplaints, useMembers } from '../data';
import { useL } from '../l';
import { Avatar, Loading, NoPermission, StatusBadge, useAgo } from '../ui';
import {
  FACILITIES, facilityText, pct, RATIONS, rationShort, rationTag, rationText, useFamilies, useVillageStats, useWard,
  WARD_FACILITY_KINDS, wardFacilityText, type Ward, type WardFacility, type WardStats,
} from '../family';

const FAC_ICON: Record<string, React.ReactNode> = {
  handpump: <Droplets />, streetlight: <Lamp />, tank: <Container />, anganwadi: <Baby />, school: <School />, other: <Building2 />,
};

export default function WardDetail() {
  const { n } = useParams();
  const L = useL();
  const me = useMe();
  const village = useVillage().data;
  usePageTitle(L(`वार्ड ${n}`, `Ward ${n}`));
  if (!can(me, 'families.manage')) return <NoPermission />;
  const w = Number(n);
  if (!Number.isInteger(w) || w < 1 || w > (village?.wardCount ?? 11)) {
    return <div className="card card-l"><div className="bold">{L('यह वार्ड नहीं मिला', 'Ward not found')}</div><Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/wards">{L('सभी वार्ड', 'All wards')}</Link></div>;
  }
  return <Detail n={w} />;
}

function Detail({ n }: { n: number }) {
  const L = useL();
  const { tr } = useLang();
  const me = useMe();
  const ago = useAgo();
  const ward = useWard(String(n));
  const stats = useVillageStats();
  const families = useFamilies(n);
  const member = useMembers().data.find((m) => m.role === 'ward' && m.ward === n && m.active);
  const complaints = useComplaints(me, 500).data.filter((c) => c.ward === n && ['new', 'assigned', 'in_progress'].includes(c.status));
  const works = useWorks(currentFY()).data.filter((x) => x.wards.includes(n) && x.status !== 'completed');
  const [edit, setEdit] = useState(false);

  const s = (stats.data?.w?.[String(n)] ?? {}) as WardStats;
  const fam = s.fam ?? 0;
  const records = ward.data?.records ?? { families: 0, population: 0 };
  const recent = useMemo(() => families.data.slice().sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)).slice(0, 5), [families.data]);
  const maxRation = Math.max(1, ...RATIONS.map((r) => s.ration?.[r] ?? 0));

  if ((ward.loading && !ward.data) || (stats.loading && !stats.data)) return <Loading />;
  const coverage: [string, number][] = [
    [L('पक्का मकान', 'Pucca house'), s.house?.pakka ?? 0],
    ...FACILITIES.map((k) => [facilityText(k, L), s.has?.[k] ?? 0] as [string, number]),
  ];
  return (
    <>
      <Link className="row small semi hide-m" to="/staff/wards" style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}><ArrowLeft style={{ width: 18 }} />{L('सभी वार्ड', 'All wards')}</Link>

      <div className="card card-l" style={{ marginBottom: 20 }}>
        <div className="row wrap" style={{ gap: 16, alignItems: 'flex-start' }}>
          <div className="wcard"><div className="wn" style={{ width: 60, height: 60, fontSize: 24 }}>{n}</div></div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ fontSize: 22 }}>{L(`वार्ड ${n}`, `Ward ${n}`)}</h1>
            <div className="subtle" id="wdd-areas">{ward.data?.areas || L('मोहल्ले अभी नहीं जोड़े', 'No areas added yet')}</div>
            {member && (
              <div className="row" style={{ gap: 10, marginTop: 10 }}>
                <Avatar name={member.name} seed={member.uid} size={38} />
                <div><div className="small semi">{member.name} <span className="tag blue-tag" style={{ marginLeft: 4 }}>{L('वार्ड पंच', 'Ward member')}</span></div><div className="xs muted">+91 {member.phone.replace(/^\+91/, '').replace(/(\d{5})(\d{5})/, '$1 $2')}</div></div>
              </div>
            )}
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setEdit(true)} id="wdd-edit"><SquarePen />{L('वार्ड जानकारी बदलें', 'Edit ward details')}</button>
            <Link className="btn btn-primary btn-sm" to={`/staff/families/new?ward=${n}`}><HousePlus />{L('परिवार जोड़ें', 'Add family')}</Link>
          </div>
        </div>
      </div>

      <div className="two">
        <div className="stack-l">
          <section className="grid g-2 d-g-4" id="wdd-stats">
            <div className="card stat"><div className="label"><House />{L('परिवार', 'Families')}</div><div className="num">{num(records.families)}</div>
              <div className="delta">{L(`सर्वे ${fam} · बाकी ${Math.max(0, records.families - fam)}`, `surveyed ${fam} · left ${Math.max(0, records.families - fam)}`)}</div></div>
            <div className="card stat"><div className="label"><Users />{L('लोग (सर्वे में)', 'People (survey)')}</div><div className="num" data-v={s.ppl ?? 0}>{num(s.ppl ?? 0)}</div>
              <div className="delta">{L(`पुरुष ${s.male ?? 0} · महिला ${s.female ?? 0}`, `men ${s.male ?? 0} · women ${s.female ?? 0}`)}</div></div>
            <div className="card stat"><div className="label"><IdCard />{L('जॉब कार्ड', 'Job cards')}</div><div className="num">{num(s.job ?? 0)}</div>
              <div className="delta">{s.job ? L(`इस साल औसत ${Math.round((s.jobDays ?? 0) / s.job)} दिन काम`, `avg ${Math.round((s.jobDays ?? 0) / s.job)} days of work this year`) : '—'}</div></div>
            <Link className="card stat" to={`/staff/families?ward=${n}&gaps=1`}><div className="label"><SearchCheck />{L('योजना गैप', 'Scheme gaps')}</div>
              <div className="num" style={{ color: s.gapFam ? 'var(--terracotta-600)' : undefined }}>{num(s.gapFam ?? 0)}</div>
              <div className="delta">{L('परिवार जिन्हें कोई लाभ नहीं मिल रहा', 'families missing a benefit')}</div></Link>
          </section>

          <div className="card" id="wdd-ration">
            <div className="row-between" style={{ marginBottom: 10 }}><div className="bold">{L('राशन कार्ड — श्रेणी अनुसार', 'Ration cards by category')}</div><span className="subtle">{L(`सर्वे हुए ${fam} परिवार`, `${fam} surveyed families`)}</span></div>
            {RATIONS.map((r) => {
              const v = s.ration?.[r] ?? 0;
              const none = r === 'none';
              return (
                <div className="meter-row" key={r} data-r={r}>
                  <span className="l" style={none ? { color: 'var(--terracotta-600)', fontWeight: 700 } : undefined}>{rationText(r, L)}</span>
                  <div className="progress"><i style={{ width: `${(v / maxRation) * 100}%`, background: none ? 'var(--terracotta-600)' : undefined }} /></div>
                  <span className="v" style={none ? { color: 'var(--terracotta-600)' } : undefined}>{v}</span>
                </div>
              );
            })}
          </div>

          <div className="card" id="wdd-cover">
            <div className="row-between" style={{ marginBottom: 10 }}><div className="bold">{L('सुविधाएं — कितने परिवारों के पास', 'Facilities: how many families have them')}</div><span className="subtle">{L(`सर्वे हुए ${fam} में से`, `of ${fam} surveyed`)}</span></div>
            {coverage.map(([label, v]) => {
              const p = pct(v, fam);
              return (
                <div className="meter-row" key={label}>
                  <span className="l">{label}</span>
                  <div className="progress"><i style={{ width: `${p}%`, background: p < 85 ? 'var(--marigold-500)' : undefined }} /></div>
                  <span className="v">{v} · {p}%</span>
                </div>
              );
            })}
          </div>

          <section>
            <div className="section-title"><h2 style={{ fontSize: 17 }}>{L('हाल में जोड़े / बदले परिवार', 'Recently added or changed families')}</h2>
              <Link to={`/staff/families?ward=${n}`}>{L(`वार्ड ${n} के सभी ${families.data.length} देखें`, `See all ${families.data.length} in ward ${n}`)} <ChevronRight /></Link></div>
            {families.loading && !families.data.length ? <Loading /> : recent.length ? (
              <div className="list">
                {recent.map((f) => (
                  <Link key={f.id} className="li" style={{ alignItems: 'center' }} to={`/staff/families/${f.id}`}>
                    <span className="tag" style={{ minWidth: 58, justifyContent: 'center' }}>{f.house}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="semi">{f.head} <span className="xs muted">· {L(`${f.size} सदस्य`, `${f.size} members`)}</span></div>
                      <div className="row wrap xs" style={{ gap: 8, marginTop: 4 }}>
                        <span className={`tag ${rationTag(f.ration)}`}>{rationShort(f.ration, L)}</span>
                        {f.jobCard === 'yes' && <span className="muted">{L('जॉब कार्ड', 'job card')}</span>}
                        {f.gapCount > 0 && <span className="semi" style={{ color: 'var(--terracotta-600)' }}>{L(`${f.gapCount} गैप`, `${f.gapCount} gaps`)}</span>}
                        <span className="muted">{ago(f.updatedAt?.toDate())}</span>
                      </div>
                    </div>
                    <ChevronRight style={{ color: 'var(--ink-3)' }} />
                  </Link>
                ))}
              </div>
            ) : <div className="card flat subtle">{L('इस वार्ड में अभी कोई परिवार दर्ज नहीं', 'No families recorded in this ward yet')}</div>}
          </section>
        </div>

        <aside className="stack-l">
          <div className="card" id="wdd-fac">
            <div className="row-between" style={{ marginBottom: 6 }}><span className="bold">{L('वार्ड की सुविधाएं', 'Ward facilities')}</span><button className="link-btn semi small" style={{ textDecoration: 'none', color: 'var(--green-700)' }} onClick={() => setEdit(true)}>{L('बदलें', 'Edit')}</button></div>
            {(ward.data?.facilities ?? []).length ? ward.data!.facilities.map((f, i) => (
              <div key={i} className="row" style={{ gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line-2)' }}>
                <span className="ico sm">{FAC_ICON[f.kind] ?? FAC_ICON.other}</span>
                <div style={{ flex: 1, minWidth: 0 }}><div className="small semi">{f.kind === 'other' && f.note ? f.note : wardFacilityText(f.kind, L)}</div>
                  <div className="xs muted">{f.count}{f.bad ? L(` · ${f.bad} ख़राब`, ` · ${f.bad} not working`) : ''}{f.note && f.kind !== 'other' ? ` · ${f.note}` : ''}</div></div>
                {f.bad ? <span className="yn w"><TriangleAlert />{L(`${f.bad} ख़राब`, `${f.bad} broken`)}</span> : <span className="yn y"><CircleCheck />{L('ठीक', 'OK')}</span>}
              </div>
            )) : <p className="subtle small">{L('अभी कुछ नहीं जोड़ा', 'Nothing added yet')}</p>}
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: 6 }}><span className="bold">{L('खुली शिकायतें', 'Open complaints')}</span><Link className="semi small" style={{ color: 'var(--green-700)' }} to={`/staff/complaints?ward=${n}`}>{L('सभी', 'All')}</Link></div>
            {complaints.length ? complaints.slice(0, 4).map((c) => (
              <Link key={c.id} to={`/staff/complaints/${c.number}`} style={{ display: 'block', padding: '8px 0', borderBottom: '1px solid var(--line-2)' }}>
                <div className="small semi">{c.number}</div>
                <div className="row-between" style={{ marginTop: 2 }}><span className="xs muted">{c.assigneeName ?? L('सौंपना बाकी', 'not assigned')}</span><StatusBadge status={c.status} /></div>
              </Link>
            )) : <p className="subtle small">{L('कोई खुली शिकायत नहीं', 'No open complaints')}</p>}
          </div>

          <div className="card">
            <div className="bold" style={{ marginBottom: 8 }}>{L('विकास कार्य', 'Works')}</div>
            {works.length ? works.map((x) => (
              <div key={x.id} style={{ padding: '6px 0' }}>
                <div className="small semi">{tr(x.title)}</div>
                <div className="progress" style={{ marginTop: 6 }}><i style={{ width: `${x.progress}%` }} /></div>
                <div className="xs muted" style={{ marginTop: 4 }}>{x.progress}% · ₹{(x.sanctionedAmount / 100000).toFixed(2)} {L('लाख', 'lakh')}</div>
              </div>
            )) : <p className="subtle small">{L('इस वार्ड में कोई कार्य नहीं चल रहा', 'No works running in this ward')}</p>}
          </div>
        </aside>
      </div>

      <WardEditor n={n} ward={ward.data} open={edit} onClose={() => setEdit(false)} />
    </>
  );
}

function WardEditor({ n, ward, open, onClose }: { n: number; ward: Ward | null; open: boolean; onClose: () => void }) {
  const L = useL();
  const me = useMe();
  const toast = useToast();
  const [areas, setAreas] = useState('');
  const [families, setFamilies] = useState('');
  const [population, setPopulation] = useState('');
  const [fac, setFac] = useState<WardFacility[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setAreas(ward?.areas ?? '');
    setFamilies(String(ward?.records.families ?? ''));
    setPopulation(String(ward?.records.population ?? ''));
    setFac(ward?.facilities ?? []);
    setErr('');
    // Only when the sheet opens: live updates must not wipe what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const setRow = (i: number, patch: Partial<WardFacility>) => setFac((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const int = (v: string) => Math.max(0, Math.min(99999, Math.round(Number(v) || 0)));

  async function save() {
    setBusy(true);
    setErr('');
    try {
      await setDoc(doc(db, 'wards', String(n)), {
        areas: areas.trim().slice(0, 300),
        records: { families: int(families), population: int(population) },
        facilities: fac.slice(0, 20).map((f) => ({ kind: f.kind, count: int(String(f.count)), bad: Math.min(int(String(f.bad)), int(String(f.count))), note: f.note?.trim() ? f.note.trim().slice(0, 80) : null })),
        updatedAt: serverTimestamp(),
        updatedBy: me.uid,
      });
      toast(L('वार्ड जानकारी सेव हुई', 'Ward details saved'));
      onClose();
    } catch (e) {
      setErr(reasonOf(e) === 'permission-denied' ? L('आपको यह बदलने की अनुमति नहीं है', 'You are not allowed to change this') : L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} label={L('वार्ड जानकारी बदलें', 'Edit ward details')}>
      <h2 style={{ fontSize: 20 }}>{L(`वार्ड ${n} — जानकारी`, `Ward ${n} details`)}</h2>
      <div className="field" style={{ marginTop: 14 }}>
        <label className="lbl" htmlFor="wde-areas">{L('मोहल्ले / इलाके', 'Areas')}</label>
        <textarea id="wde-areas" className="input" style={{ minHeight: 70 }} maxLength={300} value={areas} onChange={(e) => setAreas(e.target.value)} placeholder={L('जैसे मुख्य बाज़ार · कुम्हार मोहल्ला', 'e.g. main market · potters’ lane')} />
      </div>
      <div className="grid g-2" style={{ gap: 12, marginTop: 12 }}>
        <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="wde-fam">{L('परिवार (रिकॉर्ड)', 'Families (records)')}</label><input id="wde-fam" className="input" inputMode="numeric" value={families} onChange={(e) => setFamilies(e.target.value.replace(/\D/g, ''))} /></div>
        <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="wde-pop">{L('जनसंख्या (रिकॉर्ड)', 'Population (records)')}</label><input id="wde-pop" className="input" inputMode="numeric" value={population} onChange={(e) => setPopulation(e.target.value.replace(/\D/g, ''))} /></div>
      </div>
      <div className="form-sec" style={{ justifyContent: 'space-between', marginTop: 18 }}>
        <span>{L('सुविधाएं', 'Facilities')}</span>
        <button className="btn btn-outline btn-sm" disabled={fac.length >= 20} onClick={() => setFac((xs) => [...xs, { kind: 'handpump', count: 1, bad: 0, note: null }])}><Plus />{L('जोड़ें', 'Add')}</button>
      </div>
      <div className="stack" style={{ gap: 10 }}>
        {fac.map((f, i) => (
          <div key={i} className="mrow" data-fac={i}>
            <div className="grid g-2" style={{ gap: 10 }}>
              <select className="input" value={f.kind} onChange={(e) => setRow(i, { kind: e.target.value })} aria-label={L('प्रकार', 'Kind')}>
                {WARD_FACILITY_KINDS.map((k) => <option key={k} value={k}>{wardFacilityText(k, L)}</option>)}
              </select>
              <input className="input" value={f.note ?? ''} maxLength={80} onChange={(e) => setRow(i, { note: e.target.value })} placeholder={L('नोट (जैसे कहां ख़राब)', 'Note (e.g. which one is broken)')} aria-label={L('नोट', 'Note')} />
              <label className="row small" style={{ gap: 8 }}>{L('कुल', 'Total')}<input className="input" inputMode="numeric" style={{ width: 80 }} value={f.count} onChange={(e) => setRow(i, { count: int(e.target.value) })} /></label>
              <div className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                <label className="row small" style={{ gap: 8 }}>{L('ख़राब', 'Broken')}<input className="input" inputMode="numeric" style={{ width: 70 }} value={f.bad} onChange={(e) => setRow(i, { bad: int(e.target.value) })} /></label>
                <button className="icon-btn" aria-label={L('हटाएं', 'Remove')} onClick={() => setFac((xs) => xs.filter((_, k) => k !== i))}><Trash2 /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className="grid g-2 tight" style={{ gap: 10, marginTop: 16 }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>{L('रद्द करें', 'Cancel')}</button>
        <button className="btn btn-primary" onClick={() => void save()} disabled={busy} id="wde-save"><Save />{L('सेव करें', 'Save')}</button>
      </div>
    </Sheet>
  );
}


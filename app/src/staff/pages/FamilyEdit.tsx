// Add or change a family (design/prototype/admin-family-edit.html). Saved by saveFamily, which
// checks everything again, works out the scheme gaps, keeps the village counts and logs the change.
// Only the last 4 digits of Aadhaar / Jan Aadhaar / ration card are ever asked for.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft, ChevronDown, ChevronUp, EyeOff, History, House, HousePlug, IdCard, Lightbulb, Lock, Save, ShieldCheck,
  Trash2, UserPlus, UserRound, Users, Wheat,
} from 'lucide-react';
import { useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { getFamily, reasonOf, saveFamily } from '../../lib/callables';
import { useErrText } from '../../components/complaint';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import {
  FACILITIES, facilityText, followText, houseText, pensionText, RATIONS, rationText, ynaText, POOR,
  type FamilyInput, type Follow, type House as HouseType, type Pension, type Person, type Ration, type Sex, type Yna,
} from '../family';

const RELS: [string, string][] = [
  ['मुखिया', 'Head'], ['पत्नी', 'Wife'], ['पति', 'Husband'], ['पुत्र', 'Son'], ['पुत्री', 'Daughter'], ['पुत्रवधू', 'Daughter-in-law'],
  ['दामाद', 'Son-in-law'], ['पोता', 'Grandson'], ['पोती', 'Granddaughter'], ['मां', 'Mother'], ['पिता', 'Father'],
  ['भाई', 'Brother'], ['बहन', 'Sister'], ['अन्य', 'Other'],
];
const newId = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '').padEnd(6, '0');
const blankPerson = (rel = 'पत्नी'): Person => ({
  id: newId(), name: '', rel, sex: rel === 'मुखिया' ? 'm' : 'f', age: 0, aadhaar4: null, widow: false, disabled: false, pension: 'none', follow: 'none', note: null,
});
const blank = (ward: number): FamilyInput => ({
  ward, house: '', mohalla: null, head: '', phone: null, janAadhaar4: null, ration: 'apl', rationLast4: null,
  jobCard: 'no', jobDays: null, houseType: 'pakka', houseFollow: 'none', cardFollow: 'none',
  toilet: 'yes', tap: 'yes', lpg: 'yes', power: 'yes', members: [blankPerson('मुखिया')], consent: false,
});

export default function FamilyEdit() {
  const { id } = useParams();
  const L = useL();
  const me = useMe();
  usePageTitle(id ? L('परिवार बदलें', 'Edit family') : L('परिवार जोड़ें', 'Add family'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return id ? <LoadThenEdit id={id} /> : <NewFamily />;
}

function NewFamily() {
  const [params] = useSearchParams();
  const ward = Math.max(1, Number(params.get('ward')) || 1);
  return <Editor id={null} initial={blank(ward)} />;
}

function LoadThenEdit({ id }: { id: string }) {
  const L = useL();
  const [init, setInit] = useState<FamilyInput | null>(null);
  const [err, setErr] = useState('');
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    getFamily({ id }).then(({ summary: s, detail: d }) => setInit({
      ward: s.ward, house: s.house, mohalla: s.mohalla, head: s.head, phone: d.phone, janAadhaar4: d.janAadhaar4,
      ration: s.ration, rationLast4: d.rationLast4, jobCard: s.jobCard, jobDays: s.jobDays, houseType: s.houseType,
      houseFollow: s.follow.house ?? 'none', cardFollow: s.follow.card ?? 'none',
      toilet: s.toilet, tap: s.tap, lpg: s.lpg, power: s.power, members: d.members, consent: true,
    }), (e) => setErr(reasonOf(e)));
  }, [id]);
  if (err) return <div className="card card-l"><div className="bold">{L('परिवार खुल नहीं पाया', 'Could not open the family')}</div><Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/families">{L('परिवार रजिस्टर', 'Family register')}</Link></div>;
  return init ? <Editor id={id} initial={init} /> : <Loading />;
}

function Seg<T extends string>({ value, options, onChange, label, name }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string; name?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label} data-seg={name}>
      {options.map(([v, text]) => (
        <button type="button" key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} data-v={v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

function Last4({ id, value, onChange, prefix = 'XXXXXX' }: { id: string; value: string | null; onChange: (v: string | null) => void; prefix?: string }) {
  return (
    <div className="l4">
      <span className="x">{prefix}</span>
      <input id={id} className="input" inputMode="numeric" autoComplete="off" maxLength={4} value={value ?? ''} placeholder="____"
        onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); onChange(v || null); }} />
    </div>
  );
}

function Editor({ id, initial }: { id: string | null; initial: FamilyInput }) {
  const L = useL();
  const toast = useToast();
  const errText = useErrText();
  const navigate = useNavigate();
  const village = useVillage().data;
  const [f, setF] = useState<FamilyInput>(initial);
  const [open, setOpen] = useState<string | null>(id ? null : initial.members[0].id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = <K extends keyof FamilyInput>(k: K, v: FamilyInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const setPerson = (pid: string, patch: Partial<Person>) => setF((x) => {
    const members = x.members.map((m) => (m.id === pid ? { ...m, ...patch } : m));
    return { ...x, members, head: members[0].name };
  });
  const yna: [Yna, string][] = [['yes', ynaText('yes', L)], ['no', ynaText('no', L)], ['applied', ynaText('applied', L)]];
  const follow: [Follow, string][] = [['none', followText('none', L)], ['applied', followText('applied', L)], ['sanctioned', followText('sanctioned', L)]];

  const problems: string[] = [];
  if (!f.house.trim()) problems.push(L('मकान नंबर', 'house number'));
  if (f.members.some((m) => !m.name.trim())) problems.push(L('हर सदस्य का नाम', 'every member’s name'));
  if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) problems.push(L('सही मोबाइल नंबर', 'a valid mobile number'));
  if (!f.consent) problems.push(L('सहमति', 'consent'));

  async function save() {
    if (problems.length) { setErr(L(`भरें: ${problems.join(', ')}`, `Please fill in: ${problems.join(', ')}`)); return; }
    setBusy(true);
    setErr('');
    try {
      const family: FamilyInput = {
        ...f,
        house: f.house.trim(), head: f.members[0].name.trim(), mohalla: f.mohalla?.trim() || null,
        rationLast4: f.ration === 'none' ? null : f.rationLast4,
        jobDays: f.jobCard === 'yes' ? f.jobDays : null,
        members: f.members.map((m) => ({ ...m, name: m.name.trim(), note: m.note?.trim() || null })),
      };
      const res = await saveFamily({ id: id ?? undefined, family });
      toast(L('परिवार सेव हुआ', 'Family saved'));
      navigate(`/staff/families/${res.id}`, { replace: true });
    } catch (e) {
      setErr(reasonOf(e) === 'family-exists'
        ? L(`वार्ड ${f.ward} में मकान ${f.house} पहले से दर्ज है`, `House ${f.house} is already in ward ${f.ward}`)
        : errText(e));
      setBusy(false);
    }
  }

  const sec = (icon: ReactNode, text: string, extra?: ReactNode) => (
    <div className="form-sec" style={extra ? { justifyContent: 'space-between' } : undefined}><span className="row" style={{ gap: 8 }}>{icon}{text}</span>{extra}</div>
  );

  return (
    <>
      <Link className="row small semi hide-m" to={id ? `/staff/families/${id}` : '/staff/families'} style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}>
        <ArrowLeft style={{ width: 18 }} />{id ? L(`${initial.head} का परिवार`, `${initial.head}'s family`) : L('परिवार रजिस्टर', 'Family register')}
      </Link>
      <div className="two" style={{ ['--aside' as string]: '320px' }}>
        <form className="card card-l" onSubmit={(e) => { e.preventDefault(); void save(); }} id="fe-form">
          {sec(<House style={{ color: 'var(--green-700)' }} />, L('मकान और मुखिया', 'House and head of family'))}
          <div className="field"><span className="lbl">{L('वार्ड', 'Ward')} <span className="req">*</span></span>
            <div className="chips" style={{ flexWrap: 'wrap' }} id="fe-ward">
              {Array.from({ length: village?.wardCount ?? 11 }, (_, i) => i + 1).map((w) => (
                <button type="button" key={w} className={`chip${f.ward === w ? ' on' : ''}`} data-w={w} onClick={() => set('ward', w)}>{w}</button>
              ))}
            </div>
          </div>
          <div className="grid d-g-2" style={{ gap: 16, marginTop: 16 }}>
            <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="fe-house">{L('मकान नंबर', 'House number')} <span className="req">*</span></label>
              <input id="fe-house" className="input" maxLength={20} value={f.house} onChange={(e) => set('house', e.target.value)} placeholder={`${f.ward}/001`} /></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="fe-mohalla">{L('मोहल्ला / गली', 'Area / lane')}</label>
              <input id="fe-mohalla" className="input" maxLength={80} value={f.mohalla ?? ''} onChange={(e) => set('mohalla', e.target.value)} /></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="fe-head">{L('मुखिया का नाम', 'Head of family')} <span className="req">*</span></label>
              <input id="fe-head" className="input" maxLength={60} value={f.members[0].name} onChange={(e) => setPerson(f.members[0].id, { name: e.target.value })} /></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="fe-phone">{L('मोबाइल', 'Mobile')}</label>
              <input id="fe-phone" className="input" inputMode="tel" maxLength={10} value={f.phone ?? ''} onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10) || null)} /></div>
          </div>
          <div className="field" style={{ marginTop: 16 }}><label className="lbl" htmlFor="fe-ja">{L('जन आधार कार्ड — केवल आख़िरी 4 अंक', 'Jan Aadhaar card: last 4 digits only')}</label>
            <Last4 id="fe-ja" value={f.janAadhaar4} onChange={(v) => set('janAadhaar4', v)} />
            <div className="hint">{L('पूरा नंबर न लिखें। मिलान के लिए 4 अंक काफ़ी हैं।', 'Do not write the full number. 4 digits are enough to match.')}</div></div>

          {sec(<Wheat style={{ color: 'var(--green-700)' }} />, L('राशन कार्ड', 'Ration card'))}
          <div className="chips" style={{ flexWrap: 'wrap' }} id="fe-ration">
            {RATIONS.map((r: Ration) => <button type="button" key={r} className={`chip${f.ration === r ? ' on' : ''}`} data-r={r} onClick={() => set('ration', r)}>{rationText(r, L)}</button>)}
          </div>
          {f.ration !== 'none' ? (
            <div className="field" style={{ marginTop: 14 }}><label className="lbl" htmlFor="fe-rc">{L('कार्ड नंबर — आख़िरी 4 अंक', 'Card number: last 4 digits')}</label>
              <Last4 id="fe-rc" value={f.rationLast4} onChange={(v) => set('rationLast4', v)} /></div>
          ) : (
            <div className="field" style={{ marginTop: 14 }}><span className="lbl">{L('कार्ड के लिए फॉलो-अप', 'Follow-up for a card')}</span>
              <Seg name="cardFollow" label={L('फॉलो-अप', 'Follow-up')} value={f.cardFollow} options={follow} onChange={(v) => set('cardFollow', v)} /></div>
          )}

          {sec(<IdCard style={{ color: 'var(--green-700)' }} />, L('मनरेगा', 'MGNREGA'))}
          <div className="grid d-g-2" style={{ gap: 16 }}>
            <div className="field" style={{ margin: 0 }}><span className="lbl">{L('जॉब कार्ड', 'Job card')}</span>
              <Seg name="jobCard" label={L('जॉब कार्ड', 'Job card')} value={f.jobCard} options={yna} onChange={(v) => set('jobCard', v)} /></div>
            {f.jobCard === 'yes' && (
              <div className="field" style={{ margin: 0 }}><label className="lbl" htmlFor="fe-days">{L('इस वर्ष काम के दिन', 'Days of work this year')}</label>
                <input id="fe-days" className="input" inputMode="numeric" maxLength={3} value={f.jobDays ?? ''} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); set('jobDays', v ? Math.min(366, Number(v)) : null); }} /></div>
            )}
          </div>
          {f.jobCard !== 'yes' && POOR.includes(f.ration) && <p className="xs" style={{ color: 'var(--terracotta-600)', marginTop: 6 }}>{L('BPL/AAY परिवार बिना जॉब कार्ड — योजना गैप में गिना जाएगा', 'BPL/AAY family without a job card: counted as a scheme gap')}</p>}

          {sec(<HousePlug style={{ color: 'var(--green-700)' }} />, L('सुविधाएं', 'Facilities'))}
          <div className="fac-grid">
            <div><div className="small semi" style={{ marginBottom: 8 }}>{L('मकान', 'House')}</div>
              <Seg name="houseType" label={L('मकान', 'House')} value={f.houseType} options={(['pakka', 'kutcha', 'pmay'] as HouseType[]).map((h) => [h, houseText(h, L)])} onChange={(v) => set('houseType', v)} />
              {f.houseType === 'kutcha' && <div style={{ marginTop: 8 }}><Seg name="houseFollow" label={L('आवास फॉलो-अप', 'Housing follow-up')} value={f.houseFollow} options={follow} onChange={(v) => set('houseFollow', v)} /></div>}
            </div>
            {FACILITIES.map((k) => (
              <div key={k}><div className="small semi" style={{ marginBottom: 8 }}>{facilityText(k, L)}</div>
                <Seg name={k} label={facilityText(k, L)} value={f[k]} options={yna} onChange={(v) => set(k, v)} /></div>
            ))}
          </div>

          {sec(<Users style={{ color: 'var(--green-700)' }} />, L(`सदस्य (${f.members.length})`, `Members (${f.members.length})`),
            <button type="button" className="btn btn-outline btn-sm" id="fe-add" disabled={f.members.length >= 25}
              onClick={() => { const p = blankPerson(); setF((x) => ({ ...x, members: [...x.members, p] })); setOpen(p.id); }}><UserPlus />{L('सदस्य जोड़ें', 'Add member')}</button>)}
          <div className="stack" style={{ gap: 10 }} id="fe-members">
            {f.members.map((m, i) => (
              <Member key={m.id} m={m} head={i === 0} open={open === m.id} onToggle={() => setOpen(open === m.id ? null : m.id)}
                onChange={(patch) => setPerson(m.id, patch)} onRemove={() => setF((x) => ({ ...x, members: x.members.filter((y) => y.id !== m.id) }))} />
            ))}
          </div>

          {sec(<ShieldCheck style={{ color: 'var(--green-700)' }} />, L('सहमति', 'Consent'))}
          <label className={`consent${f.consent ? ' on' : ''}`}>
            <input type="checkbox" id="fe-consent" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} />
            <div className="small"><b>{L('परिवार ने सहमति दी', 'The family agreed')}</b>{L(' कि यह जानकारी केवल पंचायत के काम (योजनाओं का लाभ दिलाने) के लिए रखी जाए।', ' that this information is kept only for panchayat work (helping them get scheme benefits).')}
              <div className="xs muted" style={{ marginTop: 4 }}>{L('सहमति के बिना सेव नहीं होगा', 'It cannot be saved without consent')}</div></div>
          </label>

          {err && <p className="err-text" role="alert" id="fe-err">{err}</p>}
          <div className="row wrap" style={{ gap: 10, marginTop: 22 }}>
            <button className="btn btn-primary" style={{ flex: 1, minWidth: 200 }} disabled={busy} id="fe-save"><Save />{L('सेव करें', 'Save')}</button>
            <Link className="btn btn-outline" to={id ? `/staff/families/${id}` : '/staff/families'}>{L('रद्द करें', 'Cancel')}</Link>
          </div>
        </form>

        <aside className="stack-l">
          <div className="card">
            <div className="bold" style={{ marginBottom: 8 }}>{L('क्या रखते हैं, क्या नहीं', 'What we keep and what we don’t')}</div>
            <ul className="checklist small">
              <li><IdCard /><span>{L('आधार, जन आधार, राशन कार्ड — केवल आख़िरी 4 अंक', 'Aadhaar, Jan Aadhaar, ration card: last 4 digits only')}</span></li>
              <li><EyeOff /><span>{L('कार्ड की फोटो या पूरा नंबर नहीं', 'No card photos or full numbers')}</span></li>
              <li><EyeOff /><span>{L('जाति या धर्म नहीं पूछा जाता', 'Caste or religion is never asked')}</span></li>
              <li><Lock /><span>{L('ग्रामवासी यह जानकारी नहीं देख सकते', 'Villagers cannot see this information')}</span></li>
              <li><History /><span>{L('हर बदलाव गतिविधि लॉग में दर्ज', 'Every change is in the activity log')}</span></li>
            </ul>
          </div>
          <div className="card flat">
            <div className="row" style={{ gap: 8 }}><Lightbulb style={{ color: 'var(--marigold-600)' }} /><span className="small semi">{L('सेव होते ही गैप अपने-आप गिने जाते हैं', 'Gaps are counted automatically on save')}</span></div>
            <div className="xs muted" style={{ marginTop: 6 }}>{L('जैसे 60+ या विधवा सदस्य जिसे पेंशन नहीं, या परिवार जिसके पास नल नहीं।', 'For example a member aged 60+ or a widow without a pension, or a family without a tap.')}</div>
          </div>
        </aside>
      </div>
    </>
  );
}

function Member({ m, head, open, onToggle, onChange, onRemove }: {
  m: Person; head: boolean; open: boolean; onToggle: () => void; onChange: (p: Partial<Person>) => void; onRemove: () => void;
}) {
  const L = useL();
  const eligible = m.age >= 60 || m.widow || m.disabled;
  const gap = eligible && m.pension === 'none';
  const relName = (hi: string) => RELS.find(([h]) => h === hi)?.[1] ?? hi;
  return (
    <div className="mrow" style={gap ? { borderColor: '#f0c4b6' } : undefined} data-member={m.id}>
      <button type="button" className="mh" style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit', textAlign: 'left', marginBottom: open ? 12 : 0 }} onClick={onToggle} aria-expanded={open}>
        <span className={`ico sm${gap ? ' red' : ''}`}><UserRound /></span>
        <span className="semi" style={{ flex: 1 }}>{m.name || L('नया सदस्य', 'New member')} · {L(m.rel, relName(m.rel))}{m.age ? ` · ${m.age}` : ''}</span>
        {gap && <span className="yn n">{L('पेंशन नहीं', 'No pension')}</span>}
        {open ? <ChevronUp style={{ color: 'var(--ink-3)' }} /> : <ChevronDown style={{ color: 'var(--ink-3)' }} />}
      </button>
      {open && (
        <>
          <div className="mgrid">
            <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-name`}>{L('नाम', 'Name')}</label>
              <input id={`m-${m.id}-name`} className="input" maxLength={60} value={m.name} onChange={(e) => onChange({ name: e.target.value })} /></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-rel`}>{L('रिश्ता', 'Relation')}</label>
              <select id={`m-${m.id}-rel`} className="input" value={m.rel} disabled={head} onChange={(e) => onChange({ rel: e.target.value })}>
                {RELS.filter(([h]) => head || h !== 'मुखिया').map(([h, en]) => <option key={h} value={h}>{L(h, en)}</option>)}
              </select></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-age`}>{L('आयु', 'Age')}</label>
              <input id={`m-${m.id}-age`} className="input" inputMode="numeric" maxLength={3} value={m.age || ''} onChange={(e) => onChange({ age: Math.min(120, Number(e.target.value.replace(/\D/g, '')) || 0) })} /></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-aad`}>{L('आधार — आख़िरी 4', 'Aadhaar: last 4')}</label>
              <Last4 id={`m-${m.id}-aad`} prefix="XXXX…" value={m.aadhaar4} onChange={(v) => onChange({ aadhaar4: v })} /></div>
          </div>
          <div className="grid d-g-2" style={{ gap: 12, marginTop: 12 }}>
            <div className="field" style={{ margin: 0 }}><span className="lbl small">{L('लिंग', 'Sex')}</span>
              <Seg name={`sex-${m.id}`} label={L('लिंग', 'Sex')} value={m.sex} options={[['m', L('पुरुष', 'Male')], ['f', L('महिला', 'Female')], ['o', L('अन्य', 'Other')]] as [Sex, string][]} onChange={(v) => onChange({ sex: v })} /></div>
            <div className="field" style={{ margin: 0 }}><span className="lbl small">{L('स्थिति', 'Status')}</span>
              <div className="chips" style={{ flexWrap: 'wrap' }}>
                <button type="button" className={`chip${m.widow ? ' on' : ''}`} data-widow onClick={() => onChange({ widow: !m.widow })}>{L('विधवा / विधुर', 'Widowed')}</button>
                <button type="button" className={`chip${m.disabled ? ' on' : ''}`} data-disabled onClick={() => onChange({ disabled: !m.disabled })}>{L('दिव्यांग', 'Disabled')}</button>
              </div></div>
            <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-pen`}>{L('पेंशन', 'Pension')}</label>
              <select id={`m-${m.id}-pen`} className="input" value={m.pension} onChange={(e) => onChange({ pension: e.target.value as Pension })}>
                {(['none', 'old', 'widow', 'disabled'] as Pension[]).map((p) => <option key={p} value={p}>{pensionText(p, L)}</option>)}
              </select></div>
            {gap ? (
              <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-fol`}>{L('पेंशन फॉलो-अप', 'Pension follow-up')}</label>
                <select id={`m-${m.id}-fol`} className="input" value={m.follow} onChange={(e) => onChange({ follow: e.target.value as Follow })}>
                  {(['none', 'applied', 'sanctioned'] as Follow[]).map((x) => <option key={x} value={x}>{followText(x, L)}</option>)}
                </select></div>
            ) : (
              <div className="field" style={{ margin: 0 }}><label className="lbl small" htmlFor={`m-${m.id}-note`}>{L('नोट', 'Note')}</label>
                <input id={`m-${m.id}-note`} className="input" maxLength={120} value={m.note ?? ''} onChange={(e) => onChange({ note: e.target.value })} placeholder={L('जैसे काम, पढ़ाई', 'e.g. work, school')} /></div>
            )}
          </div>
          {!head && <button type="button" className="btn btn-sm" style={{ marginTop: 12, color: 'var(--st-rejected)', background: 'var(--st-rejected-bg)' }} onClick={onRemove}><Trash2 />{L('सदस्य हटाएं', 'Remove member')}</button>}
        </>
      )}
    </div>
  );
}


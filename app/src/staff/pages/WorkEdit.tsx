// Add or update a work (design/prototype/admin-work-update.html): details, sanction and money,
// stage and progress, payments, photos and whether villagers see it. Saved by saveWork, which
// keeps the villagers' timeline, the staff log and the budget in step.
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { collection, doc } from 'firebase/firestore';
import {
  ArrowLeft, Check, CircleCheck, Globe, Hammer, History, ImageDown, Images, IndianRupee, KeyRound, Languages, Link2,
  ListChecks, Plus, ReceiptIndianRupee, Save,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { shortDate } from '../../lib/format';
import { reasonOf, saveWork } from '../../lib/callables';
import { useLang } from '../../lib/i18n';
import { can, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import { dateInput } from '../util';
import { FieldList, type Ctx } from '../content/Fields';
import type { Field, Rec } from '../content/schema';
import type { Fund, Work, WorkKind, WorkStage } from '../../types';
import {
  budgetTotals, fundText, fyChoices, FUNDS, kindText, KINDS, lakh2, stageBadge, STAGES, stageText, useStaffBudget,
  useStaffWork, useWorkPrivate, type WorkInput, type WorkPrivate,
} from '../works';
import { PaymentSheet } from './WorkAdmin';
import { currentFY } from '../../lib/format';

const COMPLAINT_NO = /^ACH-\d{4}-\d{4,6}$/;

export default function WorkEdit() {
  const { id } = useParams();
  const L = useL();
  const me = useMe();
  const live = useStaffWork(id);
  const priv = useWorkPrivate(id);
  usePageTitle(id ? L('कार्य अपडेट', 'Update work') : L('नया कार्य', 'New work'));
  if (!can(me, 'works.manage')) return <NoPermission />;
  if (id && ((live.loading && !live.data) || (priv.loading && !priv.data))) return <Loading />;
  if (id && !live.data) return <div className="card card-l"><div className="bold">{L('यह कार्य नहीं मिला', 'Work not found')}</div></div>;
  return <Form key={id ?? 'new'} initial={live.data} initialPriv={priv.data} />;
}

const ms = (t: { toMillis: () => number } | null | undefined) => t?.toMillis() ?? null;
const toDay = (v: number | null) => (v ? dateInput(new Date(v)) : '');
const fromDay = (v: string) => (v ? new Date(`${v}T12:00`).getTime() : null);

function Form({ initial, initialPriv }: { initial: Work | null; initialPriv: WorkPrivate | null }) {
  const L = useL();
  const { lang } = useLang();
  const toast = useToast();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const wardCount = useVillage().data?.wardCount ?? 11;
  const isNew = !initial;
  const [id] = useState(() => initial?.id ?? doc(collection(db, 'works')).id);
  const [w, setW] = useState<WorkInput>(() => ({
    fy: initial?.fy ?? currentFY(), title: initial?.title ?? { hi: '' }, description: initial?.description ?? { hi: '' },
    wards: initial?.wards ?? [], kind: initial?.kind ?? 'road', fund: initial?.fund ?? 'fc15',
    sanctionedAmount: initial?.sanctionedAmount ?? 0, sanctionNo: initial?.sanctionNo ?? null,
    sanctionDate: ms(initial?.stageDates?.sanctioned) ?? (isNew ? Date.now() : null),
    agency: initial?.agency ?? null, place: initial?.place ?? null, stage: initial?.stage ?? 'sanctioned', progress: initial?.progress ?? 0,
    startDate: ms(initial?.startDate), endDate: ms(initial?.endDate),
    contractor: initialPriv?.contractor ?? null, supervisor: initialPriv?.supervisor ?? null, complaints: initialPriv?.complaints ?? [],
    photos: initial?.photos ?? { before: [], after: [] }, visible: initial?.visible ?? true, note: null,
  }));
  const [amount, setAmount] = useState(initial ? String(initial.sanctionedAmount) : '');
  const [complaintsText, setComplaintsText] = useState((initialPriv?.complaints ?? []).join(', '));
  const [en, setEn] = useState(!!(initial?.title.en || initial?.description?.en));
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const budget = useStaffBudget(w.fy).data;
  const left = useMemo(() => budgetTotals(budget).rows.find((r) => r.f === w.fund), [budget, w.fund]);

  useEffect(() => {
    if (hash === '#photos') setTimeout(() => document.getElementById('photos')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 200);
  }, [hash]);

  const set = <K extends keyof WorkInput>(k: K, v: WorkInput[K]) => { setW((x) => ({ ...x, [k]: v })); if (err) setErr(''); };
  const ctx: Ctx = useMemo(() => ({ L, en, docId: id, isNew, wardCount, bad, onError: setErr, setBusy: setUploading }), [L, en, id, isNew, wardCount, bad]);
  const textFields: Field[] = [
    { k: 'title', type: 'i18n', label: ['कार्य का नाम', 'Name of the work'], req: true, max: 120 },
    { k: 'description', type: 'i18n', label: ['विवरण (ग्रामवासियों को दिखेगा)', 'Description (villagers see it)'], multiline: true, max: 1000 },
    { k: 'wards', type: 'wards', label: ['वार्ड', 'Wards'], hint: ['कोई न चुनें तो "पूरा गांव"', 'None chosen means "whole village"'] },
  ];
  const photoFields: Field[] = [
    { k: 'before', type: 'photos', label: ['पहले (अभी की जगह)', 'Before (the place as it is)'], folder: 'works' },
    { k: 'after', type: 'photos', label: ['काम के दौरान / बाद में', 'During / after the work'], folder: 'works' },
  ];
  const done = w.stage === 'done' || w.stage === 'paid';
  const n = Math.round(Number(amount.replace(/[,\s]/g, '')) || 0);

  async function save() {
    const b = new Set<string>();
    if (!w.title.hi.trim()) b.add('title');
    const complaints = complaintsText.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
    const badNo = complaints.find((c) => !COMPLAINT_NO.test(c));
    setBad(b);
    if (b.size || !amount.trim() || Number.isNaN(Number(amount.replace(/[,\s]/g, ''))) || badNo) {
      setErr(badNo ? L(`शिकायत नंबर "${badNo}" सही नहीं — जैसे ACH-2026-0034`, `Complaint number "${badNo}" is not right, e.g. ACH-2026-0034`)
        : L('कार्य का नाम और स्वीकृत राशि भरें', 'Fill in the name and the sanctioned amount'));
      return;
    }
    setBusy(true);
    setErr('');
    const tidy = (s: string | null) => (s?.trim() ? s.trim() : null);
    const desc = w.description?.hi.trim() ? { hi: w.description.hi.trim(), ...(w.description.en?.trim() ? { en: w.description.en.trim() } : {}) } : null;
    try {
      await saveWork({
        id, create: isNew,
        work: {
          ...w, title: { hi: w.title.hi.trim(), ...(w.title.en?.trim() ? { en: w.title.en.trim() } : {}) }, description: desc,
          sanctionedAmount: n, sanctionNo: tidy(w.sanctionNo), agency: tidy(w.agency), place: tidy(w.place),
          contractor: tidy(w.contractor), supervisor: tidy(w.supervisor), note: tidy(w.note), complaints: [...new Set(complaints)],
          progress: done ? 100 : w.progress,
        },
      });
      toast(isNew ? L('कार्य जुड़ गया', 'Work added') : L('कार्य अपडेट हुआ', 'Work updated'));
      navigate(`/staff/works/${id}`, { replace: true });
    } catch (e) {
      setErr(reasonOf(e) === 'permission-denied' ? L('आपको यह अनुमति नहीं है', 'You are not allowed to do this') : L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }

  const back = initial ? `/staff/works/${id}` : '/staff/works';
  const sec = (icon: React.ReactNode, hi: string, enText: string, extra?: React.ReactNode, secId?: string) => (
    <div className="form-sec" id={secId} style={extra ? { justifyContent: 'space-between' } : undefined}>
      <span className="row" style={{ gap: 8 }}>{icon}{L(hi, enText)}</span>{extra}
    </div>
  );

  return (
    <>
      <Link className="row small semi hide-m" to={back} style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}><ArrowLeft style={{ width: 18 }} />{initial ? initial.title.hi : L('विकास कार्य', 'Development works')}</Link>
      <div className="fm">
        <form className="card card-l" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate id="we-form">
          <button type="button" className="switch-line" role="switch" aria-checked={en} onClick={() => setEn(!en)}
            style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', marginBottom: 8 }}>
            <span className="ico sm blue"><Languages /></span>
            <div style={{ flex: 1 }}><div className="small semi">{L('अंग्रेज़ी भी लिखें', 'Also write in English')}</div><div className="xs muted">{L('खाली रहने पर अंग्रेज़ी वालों को हिंदी दिखेगी', 'Left empty, English readers see the Hindi')}</div></div>
            <span className={`toggle${en ? ' on' : ''}`} />
          </button>
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            {sec(<Hammer style={{ color: 'var(--green-700)' }} />, 'कार्य की जानकारी', 'About the work')}
            <FieldList fields={textFields} value={w as unknown as Rec} onChange={(v) => { setW(v as unknown as WorkInput); if (bad.size) setBad(new Set()); }} ctx={ctx} />
            <div className="field" style={{ marginTop: 16 }}>
              <span className="lbl">{L('प्रकार', 'Type')}</span>
              <div className="chips" style={{ flexWrap: 'wrap' }} id="we-kind">
                {KINDS.map((k) => <button key={k} type="button" data-kind={k} className={`chip${w.kind === k ? ' on' : ''}`} aria-pressed={w.kind === k} onClick={() => set('kind', k as WorkKind)}>{kindText(k, L)}</button>)}
              </div>
            </div>
            <div className="field" style={{ marginTop: 16 }}>
              <label className="lbl" htmlFor="we-place">{L('जगह', 'Place')}</label>
              <input id="we-place" className="input" maxLength={160} value={w.place ?? ''} onChange={(e) => set('place', e.target.value)} placeholder={L('जैसे शिव मंदिर से राजकीय विद्यालय तक', 'e.g. from the Shiv temple to the government school')} />
            </div>

            {sec(<IndianRupee style={{ color: 'var(--green-700)' }} />, 'स्वीकृति और पैसा', 'Sanction and money')}
            <div className="grid d-g-3" style={{ gap: 16 }}>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-fy">{L('वित्त वर्ष', 'Financial year')}</label>
                <select id="we-fy" className="input" value={w.fy} onChange={(e) => set('fy', e.target.value)}>{fyChoices().map((y) => <option key={y}>{y}</option>)}</select>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-fund">{L('फंड', 'Fund')} <span className="req">*</span></label>
                <select id="we-fund" className="input" value={w.fund} onChange={(e) => set('fund', e.target.value as Fund)}>{FUNDS.map((f) => <option key={f} value={f}>{fundText(f, L)}</option>)}</select>
                {left && <div className="hint" id="we-left">{L(`इस फंड में ₹${lakh2(left.received - left.spent)} लाख बाकी`, `₹${lakh2(left.received - left.spent)} lakh left in this fund`)}</div>}
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-amount">{L('स्वीकृत राशि (₹)', 'Sanctioned (₹)')} <span className="req">*</span></label>
                <input id="we-amount" className="input" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value); if (err) setErr(''); }} placeholder="1,95,000" />
                {n >= 100000 && <div className="hint">₹{lakh2(n)} {L('लाख', 'lakh')}</div>}
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-sno">{L('स्वीकृति नंबर', 'Sanction number')}</label>
                <input id="we-sno" className="input" maxLength={40} value={w.sanctionNo ?? ''} onChange={(e) => set('sanctionNo', e.target.value)} placeholder="138/2026" />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-sdate">{L('स्वीकृति की तारीख़', 'Sanction date')}</label>
                <input id="we-sdate" className="input" type="date" value={toDay(w.sanctionDate)} onChange={(e) => set('sanctionDate', fromDay(e.target.value))} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-contractor">{L('ठेकेदार / एजेंसी', 'Contractor / agency')}</label>
                <input id="we-contractor" className="input" maxLength={80} value={w.contractor ?? ''} onChange={(e) => set('contractor', e.target.value)} placeholder={L('बाद में भी जोड़ सकते हैं', 'Can be added later')} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-agency">{L('कार्य एजेंसी', 'Executing agency')}</label>
                <input id="we-agency" className="input" maxLength={80} value={w.agency ?? ''} onChange={(e) => set('agency', e.target.value)} placeholder={L('ग्राम पंचायत', 'Gram Panchayat')} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-sup">{L('देखरेख', 'Supervised by')}</label>
                <input id="we-sup" className="input" maxLength={80} value={w.supervisor ?? ''} onChange={(e) => set('supervisor', e.target.value)} placeholder={L('जैसे रमेश कुमार (VDO)', 'e.g. Ramesh Kumar (VDO)')} />
              </div>
            </div>

            {sec(<ListChecks style={{ color: 'var(--green-700)' }} />, 'अभी किस चरण में है', 'Stage now')}
            <div className="stage-pick" id="we-stage" role="radiogroup">
              {STAGES.map((s, i) => (
                <button key={s} type="button" role="radio" aria-checked={w.stage === s} data-stage={s}
                  className={w.stage === s ? 'on' : i < STAGES.indexOf(w.stage) ? 'past' : undefined} onClick={() => set('stage', s as WorkStage)}>
                  {i < STAGES.indexOf(w.stage) ? <CircleCheck /> : w.stage === s ? <Check /> : null}{stageText(s, L)}
                </button>
              ))}
            </div>
            <div className="row-between small" style={{ marginTop: 16 }}>
              <label className="semi" htmlFor="we-progress">{L('काम कितना हुआ', 'How much is done')}</label>
              <span className="bold" style={{ fontSize: 18 }} id="we-pct">{done ? 100 : w.progress}%</span>
            </div>
            <input id="we-progress" className="wk-range" type="range" min={0} max={100} step={5} value={done ? 100 : w.progress} disabled={done}
              onChange={(e) => set('progress', Number(e.target.value))} />
            <div className="grid d-g-2" style={{ gap: 16, marginTop: 12 }}>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-start">{STAGES.indexOf(w.stage) >= 3 ? L('शुरू हुआ', 'Started') : L('शुरू होगा', 'Will start')}</label>
                <input id="we-start" className="input" type="date" value={toDay(w.startDate)} onChange={(e) => set('startDate', fromDay(e.target.value))} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="we-end">{done ? L('पूरा हुआ', 'Finished on') : L('पूरा होने की तारीख़', 'Due by')}</label>
                <input id="we-end" className="input" type="date" value={toDay(w.endDate)} onChange={(e) => set('endDate', fromDay(e.target.value))} />
              </div>
            </div>
            <div className="field" style={{ marginTop: 16 }}>
              <label className="lbl" htmlFor="we-note">{L('क्या हुआ? (ग्रामवासियों को दिखेगा)', 'What happened? (villagers see it)')}</label>
              <input id="we-note" className="input" maxLength={200} value={w.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder={L('जैसे मंदिर वाला हिस्सा तैयार', 'e.g. the temple side is ready')} />
              <div className="hint">{L('चरण या प्रगति बदलने पर "अब तक क्या हुआ" में अपने-आप जुड़ता है', 'A stage or progress change is added to "what has happened" by itself')}</div>
            </div>

            {sec(<ReceiptIndianRupee style={{ color: 'var(--green-700)' }} />, 'भुगतान (किस्तें)', 'Payments',
              !isNew ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setPayOpen(true)}><Plus />{L('किस्त जोड़ें', 'Add payment')}</button> : undefined)}
            {initialPriv?.payments?.length ? (
              <div id="we-payments">
                {initialPriv.payments.map((p) => (
                  <div key={p.id} className="wk-pay"><div><div className="small semi">{p.label}</div><div className="xs muted">{shortDate(new Date(p.at), lang)}{p.to ? ` · ${p.to}` : ''}</div></div><span className="bold small">₹{lakh2(p.amount)} {L('लाख', 'lakh')}</span></div>
                ))}
              </div>
            ) : (
              <div className="card flat" style={{ textAlign: 'center', padding: 18 }}>
                <div className="small muted">{isNew
                  ? L('पहले कार्य सेव करें। काम शुरू होने पर हर किस्त यहां जोड़ें — बजट में खर्च अपने-आप जुड़ जाएगा।', 'Save the work first. Add each payment once work starts; the budget’s spending follows by itself.')
                  : L('अभी कोई भुगतान नहीं। हर किस्त जोड़ें — बजट में खर्च अपने-आप जुड़ जाएगा।', 'No payments yet. Add each one; the budget’s spending follows by itself.')}</div>
              </div>
            )}

            {sec(<Images style={{ color: 'var(--green-700)' }} />, 'फोटो', 'Photos', undefined, 'photos')}
            <FieldList fields={photoFields} value={w.photos as unknown as Rec} onChange={(v) => set('photos', v as unknown as WorkInput['photos'])} ctx={ctx} />

            {sec(<Link2 style={{ color: 'var(--green-700)' }} />, 'जुड़ी शिकायतें', 'Linked complaints')}
            <div className="field" style={{ margin: 0 }}>
              <label className="lbl" htmlFor="we-complaints">{L('शिकायत नंबर', 'Complaint numbers')}</label>
              <input id="we-complaints" className="input" value={complaintsText} onChange={(e) => setComplaintsText(e.target.value)} placeholder="ACH-2026-0034" />
              <div className="hint">{L('जो शिकायतें यह कार्य पूरा होने पर हल होंगी · कॉमा से अलग करें', 'Complaints this work will resolve · separate with commas')}</div>
            </div>

            {sec(<Globe style={{ color: 'var(--green-700)' }} />, 'ग्रामवासी', 'Villagers')}
            <div className="switch-row">
              <div><div className="small semi">{L('"विकास कार्य" पेज पर दिखाएं', 'Show on the "works" page')}</div><div className="xs muted">{L('नाम, विवरण, वार्ड, राशि, चरण, फोटो', 'name, description, ward, amount, stage, photos')}</div></div>
              <button type="button" id="we-visible" className={`toggle${w.visible ? ' on' : ''}`} role="switch" aria-checked={w.visible} aria-label={L('ग्रामवासियों को दिखाएं', 'Show to villagers')} onClick={() => set('visible', !w.visible)} />
            </div>
          </fieldset>

          {err && <p className="err-text" role="alert" style={{ marginTop: 14 }} id="we-err">{err}</p>}
          <div className="row wrap" style={{ gap: 10, marginTop: 22 }}>
            <button type="submit" className="btn btn-primary" id="we-save" style={{ flex: 1, minWidth: 200 }} disabled={busy || uploading}><Save />{busy ? L('सेव हो रहा है…', 'Saving…') : L('कार्य सेव करें', 'Save work')}</button>
            <Link className="btn btn-outline" to={back}>{L('रद्द करें', 'Cancel')}</Link>
          </div>
        </form>

        <aside className="stack-l">
          <div className="card">
            <div className="bold" style={{ marginBottom: 8 }}>{L('ग्रामवासियों को ऐसा दिखेगा', 'Villagers will see')}</div>
            {w.visible ? (
              <div className="card work" style={{ boxShadow: 'none' }} id="we-preview">
                <div className="row-between"><span className="tag">{w.wards.length ? L(`वार्ड ${w.wards.join(', ')}`, `Ward ${w.wards.join(', ')}`) : L('सभी वार्ड', 'All wards')}</span><span className={`badge ${stageBadge(w.stage)}`}>{stageText(w.stage, L)}</span></div>
                <div className="bold" style={{ marginTop: 8 }}>{w.title.hi || L('कार्य का नाम', 'Name of the work')}</div>
                <div className="meta2"><span>₹{lakh2(n)} {L('लाख', 'lakh')}</span><span>{fundText(w.fund, L)}</span></div>
              </div>
            ) : <div className="subtle small">{L('यह कार्य ग्रामवासियों से छिपा रहेगा।', 'This work stays hidden from villagers.')}</div>}
          </div>
          <div className="card">
            <ul className="checklist small">
              <li><History /><span>{L('हर बदलाव गतिविधि लॉग में दर्ज', 'Every change goes into the activity log')}</span></li>
              <li><ReceiptIndianRupee /><span>{L('किस्तें बजट के "खर्च" में अपने-आप जुड़ती हैं', 'Payments are added to the budget’s spending by themselves')}</span></li>
              <li><ImageDown /><span>{L('फोटो अपने-आप छोटी होकर अपलोड', 'Photos are made smaller before upload')}</span></li>
            </ul>
          </div>
          <div className="xs muted row" style={{ gap: 4, padding: '0 4px' }}><KeyRound style={{ width: 14 }} />{L('"विकास कार्य" अनुमति वाले स्टाफ भी जोड़ सकते हैं · हटाना केवल प्रधान', 'Staff with the "works" permission can add too · only the Pradhan deletes')}</div>
        </aside>
      </div>
      {initial && <PaymentSheet open={payOpen} onClose={() => setPayOpen(false)} w={initial} />}
    </>
  );
}

// One work (design/prototype/admin-work.html): stages, money with each payment, details, photos,
// "show to villagers", the staff log and linked complaints. Payments go through addWorkPayment so
// the budget follows; removing a payment or the work is the Pradhan's alone.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ChevronRight, ExternalLink, EyeOff, Hammer, ImagePlus, Plus, SquarePen, Trash2, X } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle, useToast } from '../../lib/hooks';
import { longDate, shortDate } from '../../lib/format';
import { publicFileUrl } from '../../lib/firebase';
import { addWorkPayment, deleteWork, reasonOf, removeWorkPayment, setWorkVisible } from '../../lib/callables';
import { Sheet } from '../../components/ui';
import { categoryIcon } from '../../components/complaint';
import { can, isPradhan, useMe } from '../auth';
import { useComplaints } from '../data';
import { useL } from '../l';
import { ConfirmSheet, Loading, NoPermission } from '../ui';
import { dateInput } from '../util';
import type { Work, WorkStage } from '../../types';
import {
  fundText, isLate, kindText, lakh2, stageBadge, STAGES, stageText, useStaffWork, useWorkPrivate, type Payment,
} from '../works';

export default function WorkAdmin() {
  const { id } = useParams();
  const L = useL();
  const me = useMe();
  const live = useStaffWork(id);
  usePageTitle(live.data?.title.hi ?? L('विकास कार्य', 'Development works'));
  if (!can(me, 'works.manage') && !can(me, 'budget.manage')) return <NoPermission />;
  if (live.loading && !live.data) return <Loading />;
  if (!live.data) {
    return (
      <div className="card card-l">
        <div className="bold">{L('यह कार्य नहीं मिला', 'Work not found')}</div>
        <Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/works">{L('सभी कार्य', 'All works')}</Link>
      </div>
    );
  }
  return <Detail w={live.data} />;
}

/** "lakh" amount with its unit, big. */
const Big = ({ n, L }: { n: number; L: (a: string, b: string) => string }) => <div className="money-big">₹{lakh2(n)}<span className="u"> {L('लाख', 'lakh')}</span></div>;

function Detail({ w }: { w: Work }) {
  const L = useL();
  const { lang } = useLang();
  const me = useMe();
  const toast = useToast();
  const navigate = useNavigate();
  const priv = useWorkPrivate(w.id).data;
  const complaints = useComplaints(me, 300).data;
  const editor = can(me, 'works.manage');
  const pradhan = isPradhan(me);
  const [payOpen, setPayOpen] = useState(false);
  const [removing, setRemoving] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const spent = w.spentAmount ?? 0;
  const paidPct = w.sanctionedAmount ? Math.round((spent / w.sanctionedAmount) * 100) : 0;
  const at = STAGES.indexOf(w.stage);
  const day = (s: WorkStage) => w.stageDates?.[s];
  const stageSub = (s: WorkStage, i: number): string => {
    if (i <= at) {
      if (s === 'sanctioned') return [w.sanctionNo, shortDate(day(s), lang)].filter(Boolean).join(' · ');
      if (s === 'ongoing' && i === at) return L(`${shortDate(day(s), lang)} से`, `since ${shortDate(day(s), lang)}`);
      return shortDate(day(s), lang) || '—';
    }
    if (s === 'done' && w.endDate) return L(`${shortDate(w.endDate, lang)} तक`, `by ${shortDate(w.endDate, lang)}`);
    return '—';
  };
  const photos = [...(w.photos?.before ?? []).map((p) => ({ p, label: L('पहले', 'Before') })), ...(w.photos?.after ?? []).map((p, i, a) => ({ p, label: i === a.length - 1 ? (at >= 4 ? L('बाद', 'After') : L('अभी', 'Now')) : L('काम के दौरान', 'During') }))];
  const linked = (priv?.complaints ?? []).map((n) => ({ n, c: complaints.find((c) => c.number === n) }));

  async function toggleVisible() {
    setBusy(true);
    try {
      await setWorkVisible({ id: w.id, visible: !w.visible });
      toast(w.visible ? L('ग्रामवासियों से छिपाया', 'Hidden from villagers') : L('ग्रामवासियों को दिखेगा', 'Now shown to villagers'));
    } catch {
      toast(L('बदला नहीं जा सका, फिर कोशिश करें', 'Could not change, try again'));
    } finally {
      setBusy(false);
    }
  }
  async function removePayment(reason: string) {
    if (!removing) return;
    setBusy(true);
    setErr('');
    try {
      await removeWorkPayment({ id: w.id, pid: removing.id, reason });
      toast(L('किस्त हटाई गई', 'Payment removed'));
      setRemoving(null);
    } catch {
      setErr(L('हटाई नहीं जा सकी, फिर कोशिश करें', 'Could not remove, try again'));
    } finally {
      setBusy(false);
    }
  }
  async function remove(reason: string) {
    setBusy(true);
    setErr('');
    try {
      await deleteWork({ id: w.id, reason });
      toast(L('कार्य हटाया गया', 'Work deleted'));
      navigate('/staff/works', { replace: true });
    } catch {
      setErr(L('हटाया नहीं जा सका, फिर कोशिश करें', 'Could not delete, try again'));
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="row small semi hide-m" to="/staff/works" style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}><ArrowLeft style={{ width: 18 }} />{L('विकास कार्य', 'Development works')}</Link>

      <div className="card card-l" style={{ marginBottom: 20 }} id="wa-head">
        <div className="row-between wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 240, flex: 1 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="tag">{w.wards.length ? L(`वार्ड ${w.wards.join(', ')}`, `Ward ${w.wards.join(', ')}`) : L('सभी वार्ड', 'All wards')}</span>
              <span className="tag grey">{kindText(w.kind, L)}</span>
              <span className={`badge ${stageBadge(w.stage)}`}>{stageText(w.stage, L)}</span>
              {isLate(w) && <span className="badge st-rejected">{L('देरी से', 'Late')}</span>}
              {!w.visible && <span className="tag grey"><EyeOff className="i-inline" /> {L('ग्रामवासियों से छिपा', 'Hidden from villagers')}</span>}
            </div>
            <div className="bold" style={{ fontSize: 21, marginTop: 8 }}>{w.title.hi}</div>
            <div className="subtle">{[w.place, fundText(w.fund, L), w.fy].filter(Boolean).join(' · ')}</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {w.visible && <a className="btn btn-outline btn-sm" href={`/works/${w.id}`} target="_blank" rel="noreferrer"><ExternalLink />{L('ग्रामवासी पेज', 'Villager page')}</a>}
            {editor && <Link className="btn btn-primary btn-sm" to={`/staff/works/${w.id}/edit`} id="wa-edit"><SquarePen />{L('अपडेट करें', 'Update')}</Link>}
          </div>
        </div>
        <div className="stages" style={{ marginTop: 20 }} id="wa-stages">
          {STAGES.map((s, i) => (
            <div key={s} data-stage={s} className={i < at || (i === at && (s === 'done' || s === 'paid')) ? 'done' : i === at ? 'now' : undefined}>
              {stageText(s, L)}{s === 'ongoing' && i === at ? ` · ${w.progress}%` : ''}<small>{stageSub(s, i)}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="wd">
        <div className="stack-l">
          <div className="card" id="wa-money">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <div className="bold">{L('पैसा', 'Money')}</div>
              {editor && <button className="btn btn-outline btn-sm" id="wa-pay" onClick={() => setPayOpen(true)}><Plus />{L('किस्त जोड़ें', 'Add payment')}</button>}
            </div>
            <div className="grid g-3" style={{ gap: 12, marginBottom: 14 }}>
              <div><div className="xs muted">{L('स्वीकृत', 'Sanctioned')}</div><Big n={w.sanctionedAmount} L={L} /></div>
              <div><div className="xs muted">{L('भुगतान हुआ', 'Paid')}</div><Big n={spent} L={L} /></div>
              <div><div className="xs muted">{L('बाकी', 'Left')}</div><Big n={Math.max(0, w.sanctionedAmount - spent)} L={L} /></div>
            </div>
            <div className="progress"><i style={{ width: `${Math.min(100, paidPct)}%` }} /></div>
            <div className="xs muted" style={{ marginTop: 6 }}>{L(`स्वीकृत राशि का ${paidPct}% भुगतान · काम ${w.progress}% पूरा`, `${paidPct}% of the sanctioned amount paid · work ${w.progress}% done`)}</div>
            {priv?.payments?.length ? (
              <div className="table-wrap" style={{ marginTop: 14 }}>
                <table className="table" id="wa-payments">
                  <thead><tr><th>{L('किस्त', 'Payment')}</th><th>{L('तारीख़', 'Date')}</th><th>{L('किसे', 'To')}</th><th className="num">{L('राशि', 'Amount')}</th>{pradhan && <th />}</tr></thead>
                  <tbody>
                    {priv.payments.map((p) => (
                      <tr key={p.id} data-pid={p.id}>
                        <td className="semi">{p.label}</td>
                        <td>{shortDate(new Date(p.at), lang)}</td>
                        <td>{p.to ?? '—'}</td>
                        <td className="num">₹{lakh2(p.amount)} {L('लाख', 'lakh')}</td>
                        {pradhan && <td><button className="icon-btn sm" aria-label={L('किस्त हटाएं', 'Remove payment')} onClick={() => { setErr(''); setRemoving(p); }}><X /></button></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="subtle small" style={{ marginTop: 12 }}>{L('अभी कोई भुगतान नहीं।', 'No payments yet.')}</div>}
          </div>

          <div className="card" id="wa-info">
            <div className="bold" style={{ marginBottom: 14 }}>{L('जानकारी', 'Details')}</div>
            <div className="wk-kv">
              <div><div className="k">{L('स्वीकृति नंबर', 'Sanction no.')}</div><div className="v">{w.sanctionNo ?? '—'}</div></div>
              <div><div className="k">{L('कार्य एजेंसी', 'Agency')}</div><div className="v">{w.agency ?? L('ग्राम पंचायत', 'Gram Panchayat')}</div></div>
              <div><div className="k">{L('ठेकेदार', 'Contractor')}</div><div className="v">{priv?.contractor ?? '—'}</div></div>
              <div><div className="k">{L('शुरू', 'Started')}</div><div className="v">{w.startDate ? longDate(w.startDate, lang) : '—'}</div></div>
              <div><div className="k">{w.stage === 'done' || w.stage === 'paid' ? L('पूरा हुआ', 'Finished') : L('पूरा होने की तारीख़', 'Due by')}</div><div className={`v${isLate(w) ? ' late' : ''}`}>{w.endDate ? longDate(w.endDate, lang) : '—'}</div></div>
              <div><div className="k">{L('देखरेख', 'Supervised by')}</div><div className="v">{priv?.supervisor ?? '—'}</div></div>
            </div>
            {w.description?.hi && <p className="small muted" style={{ marginTop: 14 }}>{w.description.hi}</p>}
          </div>

          <div className="card" id="wa-photos">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <span className="bold">{L('फोटो', 'Photos')}</span>
              {editor && <Link className="btn btn-outline btn-sm" to={`/staff/works/${w.id}/edit#photos`}><ImagePlus />{L('फोटो जोड़ें', 'Add photos')}</Link>}
            </div>
            {photos.length ? (
              <div className="wk-ba">
                {photos.slice(-3).map(({ p, label }) => (
                  <a key={p} className="work-ph" href={publicFileUrl(p)} target="_blank" rel="noreferrer"><img src={publicFileUrl(p)} alt={label} loading="lazy" /><span className="ph-note">{label}</span></a>
                ))}
              </div>
            ) : <div className="subtle small">{L('अभी कोई फोटो नहीं। काम से पहले और बाद की फोटो ग्रामवासियों का भरोसा बढ़ाती है।', 'No photos yet. Before and after photos build villagers’ trust.')}</div>}
          </div>
        </div>

        <aside className="stack-l">
          <div className="card" id="wa-visible">
            <div className="row-between" style={{ gap: 12 }}>
              <div><div className="small semi">{L('ग्रामवासियों को दिखाएं', 'Show to villagers')}</div><div className="xs muted">{L('नाम, प्रगति, राशि, फोटो', 'name, progress, amount, photos')}</div></div>
              <button className={`toggle${w.visible ? ' on' : ''}`} role="switch" aria-checked={w.visible} aria-label={L('ग्रामवासियों को दिखाएं', 'Show to villagers')} disabled={!editor || busy} onClick={() => void toggleVisible()} />
            </div>
            <div className="xs muted" style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line-2)' }}>
              {L('ठेकेदार को भुगतान की किस्तें ग्रामवासी पेज पर केवल कुल राशि के रूप में दिखती हैं।', 'Villagers see only the total paid, not each payment.')}
            </div>
          </div>
          <div className="card" id="wa-log">
            <div className="bold" style={{ marginBottom: 10 }}>{L('अपडेट', 'Updates')}</div>
            {priv?.log?.length ? (
              <div className="timeline">
                {priv.log.slice(0, 12).map((e, i) => (
                  <div key={i} className="tl done"><div className="dot"><Hammer /></div><div><div className="t small">{e.text}</div><div className="d">{shortDate(new Date(e.at), lang)} · {e.by}</div></div></div>
                ))}
              </div>
            ) : <div className="subtle small">{L('अभी कोई अपडेट नहीं।', 'No updates yet.')}</div>}
          </div>
          {linked.length > 0 && (
            <div className="card" id="wa-complaints">
              <div className="bold" style={{ marginBottom: 8 }}>{L('इस कार्य से जुड़ी शिकायत', 'Complaints linked to this work')}</div>
              <div className="stack" style={{ gap: 10 }}>
                {linked.map(({ n, c }) => (
                  <Link key={n} className="row" style={{ gap: 10 }} to={`/staff/complaints/${n}`}>
                    <span className="ico sm">{c ? categoryIcon(c.category) : <Hammer />}</span>
                    <div style={{ flex: 1, minWidth: 0 }}><div className="small semi">{n}</div>{c && <div className="xs muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>}</div>
                    <ChevronRight style={{ color: 'var(--ink-3)' }} />
                  </Link>
                ))}
              </div>
            </div>
          )}
          {pradhan && (
            <div className="danger-zone">
              <div className="small semi">{L('कार्य हटाएं', 'Delete this work')}</div>
              <div className="xs muted" style={{ margin: '4px 0 10px' }}>{L('इसकी सारी किस्तें बजट के खर्च से घट जाएंगी। केवल ग़लती से जुड़े कार्य के लिए।', 'All its payments come off the budget. Only for a work added by mistake.')}</div>
              <button className="btn btn-outline btn-sm" id="wa-delete" style={{ color: 'var(--terracotta-600)' }} onClick={() => { setErr(''); setDeleting(true); }}><Trash2 />{L('हटाएं', 'Delete')}</button>
            </div>
          )}
        </aside>
      </div>

      {editor && <PaymentSheet open={payOpen} onClose={() => setPayOpen(false)} w={w} />}
      <ConfirmSheet open={!!removing} onClose={() => setRemoving(null)} title={L('किस्त हटाएं?', 'Remove this payment?')}
        text={removing ? `${removing.label} · ₹${lakh2(removing.amount)} ${L('लाख', 'lakh')} — ${L('बजट के खर्च से भी घटेगी', 'it also comes off the budget')}` : ''}
        confirmLabel={L('हटाएं', 'Remove')} danger needReason busy={busy} error={err} onConfirm={(r) => void removePayment(r)} />
      <ConfirmSheet open={deleting} onClose={() => setDeleting(false)} title={L('यह कार्य हटाएं?', 'Delete this work?')} text={w.title.hi}
        confirmLabel={L('हटाएं', 'Delete')} danger needReason busy={busy} error={err} onConfirm={(r) => void remove(r)} />
    </>
  );
}

/** Add one payment to the contractor / workers; it is added to the budget's spending too. */
export function PaymentSheet({ open, onClose, w }: { open: boolean; onClose: () => void; w: Work }) {
  const L = useL();
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [day, setDay] = useState(dateInput(new Date()));
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const n = Math.round(Number(amount.replace(/[,\s]/g, '')) || 0);
  const over = n > 0 && (w.spentAmount ?? 0) + n > w.sanctionedAmount;

  async function save() {
    if (!label.trim() || n < 1 || !day) { setErr(L('किस्त का नाम, तारीख़ और राशि भरें', 'Fill in the name, date and amount')); return; }
    setBusy(true);
    setErr('');
    try {
      await addWorkPayment({ id: w.id, payment: { at: new Date(`${day}T12:00`).getTime(), label: label.trim(), to: to.trim() || null, amount: n } });
      toast(L('किस्त जुड़ गई — बजट में भी', 'Payment added, to the budget too'));
      setLabel(''); setTo(''); setAmount('');
      onClose();
    } catch (e) {
      setErr(reasonOf(e) === 'permission-denied' ? L('आपको यह अनुमति नहीं है', 'You are not allowed to do this') : L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} label={L('किस्त जोड़ें', 'Add payment')}>
      <h2 style={{ fontSize: 20 }}>{L('किस्त जोड़ें', 'Add payment')}</h2>
      <p className="subtle small" style={{ marginTop: 4 }}>{w.title.hi}</p>
      <div className="field" style={{ marginTop: 14 }}>
        <label className="lbl" htmlFor="py-label">{L('किस्त', 'Payment')} <span className="req">*</span></label>
        <input id="py-label" className="input" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={L('जैसे दूसरी (माप पुस्तिका)', 'e.g. second (measurement book)')} />
      </div>
      <div className="grid g-2 tight" style={{ gap: 12, marginTop: 12 }}>
        <div className="field" style={{ margin: 0 }}>
          <label className="lbl" htmlFor="py-amount">{L('राशि (₹)', 'Amount (₹)')} <span className="req">*</span></label>
          <input id="py-amount" className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="3,10,000" />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label className="lbl" htmlFor="py-day">{L('तारीख़', 'Date')} <span className="req">*</span></label>
          <input id="py-day" className="input" type="date" value={day} max={dateInput(new Date())} onChange={(e) => setDay(e.target.value)} />
        </div>
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="lbl" htmlFor="py-to">{L('किसे', 'Paid to')}</label>
        <input id="py-to" className="input" maxLength={80} value={to} onChange={(e) => setTo(e.target.value)} placeholder={L('ठेकेदार / एजेंसी', 'Contractor / agency')} />
        <div className="hint">{L('ग्रामवासियों को नाम नहीं, केवल कुल भुगतान दिखता है', 'Villagers see only the total paid, not names')}</div>
      </div>
      {over && <p className="small late" style={{ marginTop: 10 }}>{L('इससे भुगतान स्वीकृत राशि से ज़्यादा हो जाएगा', 'This takes payments above the sanctioned amount')}</p>}
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className="grid g-2 tight" style={{ gap: 10, marginTop: 16 }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>{L('रद्द करें', 'Cancel')}</button>
        <button className="btn btn-primary" id="py-save" disabled={busy} onClick={() => void save()}>{L('जोड़ें', 'Add')}</button>
      </div>
    </Sheet>
  );
}

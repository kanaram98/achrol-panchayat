// Polls (design/prototype/admin-polls.html): run open polls (extend, close, share), write the
// panchayat's decision on closed ones, start new ones. Votes and results stay with the votePoll function.
import { useMemo, useState } from 'react';
import { BarChart3, CalendarPlus, CircleCheck, CircleStop, Flag, MessageCircle, Plus, Save, Send, Trash2, Vote, X } from 'lucide-react';
import { collection, deleteDoc, doc, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useLang } from '../../lib/i18n';
import { usePollResults, useQueryData } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { longDate, num } from '../../lib/format';
import { whatsappShare } from '../../lib/share';
import { useErrText } from '../../components/complaint';
import type { Poll } from '../../types';
import { can, isPradhan, useMe } from '../auth';
import { useL } from '../l';
import { ConfirmSheet, Loading, NoPermission } from '../ui';
import { dateInput } from '../util';

type P = Poll & { updatedBy?: string };
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
/** End of the chosen day (23:59 local). */
const dayEnd = (v: string) => Timestamp.fromDate(new Date(`${v}T23:59:00`));
const inDays = (n: number) => dateInput(new Date(Date.now() + n * 86_400_000));

export default function StaffPolls() {
  const L = useL();
  usePageTitle(L('मतदान', 'Polls'));
  const me = useMe();
  if (!can(me, 'polls.manage')) return <NoPermission />;
  return <Board />;
}

function Board() {
  const L = useL();
  const polls = useQueryData<P>(query(collection(db, 'polls'), orderBy('createdAt', 'desc')), []);
  const open = polls.data.filter((p) => p.status === 'open');
  const drafts = polls.data.filter((p) => p.status === 'draft');
  const closed = polls.data.filter((p) => p.status === 'closed');
  const [decide, ...past] = closed;

  if (polls.loading && !polls.data.length) return <Loading />;
  return (
    <div className="two" style={{ ['--aside' as string]: '400px' }}>
      <div className="stack-l">
        {open.map((p) => <OpenCard key={p.id} p={p} />)}
        {drafts.map((p) => <DraftCard key={p.id} p={p} />)}
        {decide && <ClosedCard key={decide.id} p={decide} />}
        {past.length > 0 && (
          <section>
            <div className="section-title"><h2 style={{ fontSize: 17 }}>{L('पिछले मतदान', 'Earlier polls')}</h2></div>
            <div className="stack">{past.map((p) => <ClosedCard key={p.id} p={p} compact />)}</div>
          </section>
        )}
        {!polls.data.length && <div className="card subtle">{L('अभी कोई मतदान नहीं। दाईं ओर से नया मतदान बनाएं।', 'No polls yet. Start one from the form.')}</div>}
      </div>
      <aside><NewPoll /></aside>
    </div>
  );
}

function Bars({ p }: { p: P }) {
  const { tr } = useLang();
  const results = usePollResults(p.id).data;
  const total = results?.total ?? 0;
  const top = Math.max(0, ...p.options.map((o) => results?.counts[o.id] ?? 0));
  return (
    <div>
      {p.options.map((o) => {
        const n = results?.counts[o.id] ?? 0;
        return (
          <div key={o.id} className={`poll-opt${n === top && n > 0 ? ' mine' : ''}`}>
            <span className="fillbg" style={{ width: `${pct(n, total)}%` }} />
            <div className="in"><span>{tr(o.label)}</span><span className="small">{num(n)} · {pct(n, total)}%</span></div>
          </div>
        );
      })}
    </div>
  );
}

function useTotal(id: string) {
  return usePollResults(id).data?.total ?? 0;
}

function OpenCard({ p }: { p: P }) {
  const L = useL();
  const { tr, lang } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const total = useTotal(p.id);
  const [extend, setExtend] = useState(false);
  const [until, setUntil] = useState(() => (p.closesAt ? dateInput(new Date(Math.max(p.closesAt.toMillis(), Date.now()) + 3 * 86_400_000)) : inDays(7)));
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function change(data: Record<string, unknown>, msg: string) {
    setBusy(true);
    setErr('');
    try {
      await updateDoc(doc(db, 'polls', p.id), { ...data, updatedBy: me.uid, updatedAt: serverTimestamp() });
      toast(msg);
      setExtend(false);
      setClosing(false);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-l">
      <div className="row-between wrap" style={{ gap: 8 }}>
        <span className="badge st-done"><Vote />{L('चालू', 'Open')}{p.closesAt ? ` · ${L(`${longDate(p.closesAt, lang)} तक`, `until ${longDate(p.closesAt, lang)}`)}` : ''}</span>
        <span className="semi">{L(`${num(total)} वोट`, `${num(total)} votes`)}</span>
      </div>
      <h2 style={{ fontSize: 20, margin: '12px 0 14px' }}>{tr(p.question)}</h2>
      <Bars p={p} />
      {extend && (
        <div className="row wrap" style={{ gap: 10, marginTop: 14, alignItems: 'flex-end' }}>
          <div className="field" style={{ margin: 0 }}>
            <label className="lbl small" htmlFor={`ex-${p.id}`}>{L('नई आखिरी तारीख', 'New last day')}</label>
            <input id={`ex-${p.id}`} className="input" type="date" min={inDays(0)} value={until} onChange={(e) => setUntil(e.target.value)} />
          </div>
          <button className="btn btn-primary" disabled={busy || !until} onClick={() => void change({ closesAt: dayEnd(until) }, L('तारीख बढ़ाई गई', 'Date extended'))}><Save />{L('सेव करें', 'Save')}</button>
          <button className="btn btn-ghost" onClick={() => setExtend(false)}>{L('रद्द', 'Cancel')}</button>
        </div>
      )}
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className="row wrap" style={{ gap: 8, marginTop: 16 }}>
        {!extend && <button className="btn btn-outline btn-sm" onClick={() => setExtend(true)}><CalendarPlus />{L('तारीख बढ़ाएं', 'Extend')}</button>}
        <button className="btn btn-outline btn-sm" onClick={() => setClosing(true)}><CircleStop />{L('अभी बंद करें', 'Close now')}</button>
        <button className="btn btn-wa btn-sm" onClick={() => whatsappShare(`*ग्राम पंचायत अचरोल — मतदान*\n${p.question.hi}\nअपना वोट दें:`, `${location.origin}/polls`)}><MessageCircle />{L('WhatsApp पर भेजें', 'Send on WhatsApp')}</button>
      </div>
      <ConfirmSheet open={closing} onClose={() => setClosing(false)} busy={busy} error={closing ? err : undefined}
        title={L('मतदान अभी बंद करें?', 'Close the poll now?')} text={L('इसके बाद कोई वोट नहीं दे पाएगा। फिर आप पंचायत का फैसला लिख सकेंगे।', 'No one can vote after this. Then you can write the panchayat’s decision.')}
        confirmLabel={L('बंद करें', 'Close')} onConfirm={() => void change({ status: 'closed', closesAt: Timestamp.now() }, L('मतदान बंद हुआ', 'Poll closed'))} />
    </section>
  );
}

const OUTCOMES: { v: Poll['outcomeStatus']; l: [string, string] }[] = [
  { v: null, l: ['विचाराधीन', 'Under consideration'] }, { v: 'progress', l: ['कार्य स्वीकृत', 'Work approved'] }, { v: 'done', l: ['लागू', 'Done'] },
];

function ClosedCard({ p, compact }: { p: P; compact?: boolean }) {
  const L = useL();
  const { tr, lang } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const total = useTotal(p.id);
  const results = usePollResults(p.id).data;
  const [open, setOpen] = useState(!compact);
  const [status, setStatus] = useState<Poll['outcomeStatus']>(p.outcomeStatus);
  const [text, setText] = useState(p.outcome?.hi ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [deleting, setDeleting] = useState(false);
  const winner = useMemo(() => {
    const w = p.options.reduce<{ id: string; n: number } | null>((best, o) => {
      const n = results?.counts[o.id] ?? 0;
      return !best || n > best.n ? { id: o.id, n } : best;
    }, null);
    const o = p.options.find((x) => x.id === w?.id);
    return o && total ? `${tr(o.label)} (${pct(w!.n, total)}%)` : '';
  }, [results, p.options, total, tr]);

  async function save() {
    setBusy(true);
    setErr('');
    try {
      await updateDoc(doc(db, 'polls', p.id), {
        outcome: text.trim() ? { ...(p.outcome ?? {}), hi: text.trim() } : null, outcomeStatus: status, updatedBy: me.uid, updatedAt: serverTimestamp(),
      });
      toast(L('फैसला अपडेट हुआ — गांव वालों को दिख रहा है', 'Decision updated — villagers can see it'));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'polls', p.id));
      toast(L('मतदान हटाया गया', 'Poll deleted'));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
      setDeleting(false);
    }
  }

  if (compact && !open) {
    return (
      <button type="button" className="card row" style={{ gap: 12, width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }} onClick={() => setOpen(true)}>
        <span className="ico sm"><BarChart3 /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="semi">{tr(p.question)}</div>
          <div className="xs muted">{[winner, L(`${num(total)} वोट`, `${num(total)} votes`)].filter(Boolean).join(' · ')}</div>
        </div>
        <span className={`tag${p.outcomeStatus === 'done' ? '' : p.outcomeStatus === 'progress' ? ' blue' : ' grey'}`}>{L(...(OUTCOMES.find((o) => o.v === p.outcomeStatus)?.l ?? OUTCOMES[0].l))}</span>
      </button>
    );
  }
  return (
    <section className="card card-l">
      <div className="row-between wrap" style={{ gap: 8 }}>
        <span className="badge st-new"><CircleCheck />{L('बंद', 'Closed')}{p.outcome ? ` · ${L('फैसला दिख रहा है', 'decision shown')}` : ''}</span>
        <span className="small muted">{p.closesAt ? L(`${longDate(p.closesAt, lang)} को बंद`, `closed ${longDate(p.closesAt, lang)}`) : ''} · {L(`${num(total)} वोट`, `${num(total)} votes`)}</span>
      </div>
      <h2 style={{ fontSize: 19, margin: '12px 0 14px' }}>{tr(p.question)}</h2>
      <Bars p={p} />
      <div className="divider" />
      <div className="row semi" style={{ gap: 8 }}><Flag style={{ width: 18, color: 'var(--green-700)' }} />{L('पंचायत का फैसला', 'Panchayat decision')}</div>
      <p className="xs muted" style={{ marginTop: 2 }}>{L('गांव वालों को परिणाम के साथ दिखता है', 'Villagers see it with the result')}</p>
      <div className="seg" style={{ marginTop: 10 }}>
        {OUTCOMES.map((o) => <button key={String(o.v)} type="button" className={status === o.v ? 'on' : ''} aria-pressed={status === o.v} onClick={() => setStatus(o.v)}>{L(...o.l)}</button>)}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="lbl small" htmlFor={`oc-${p.id}`}>{L('गांव वालों के लिए एक लाइन', 'One line for villagers')}</label>
        <input id={`oc-${p.id}`} className="input" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder={L('जैसे: मुख्य बाज़ार में 40 LED लाइट स्वीकृत — काम जनवरी में', 'e.g. 40 LED lights approved for the market — work in January')} />
      </div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
        <button className="btn btn-primary" disabled={busy} onClick={() => void save()}><Save />{L('फैसला अपडेट करें', 'Update decision')}</button>
        {compact && <button className="btn btn-ghost" onClick={() => setOpen(false)}>{L('छोटा करें', 'Collapse')}</button>}
        {isPradhan(me) && <button className="btn btn-ghost" style={{ color: 'var(--terracotta-600)', marginLeft: 'auto' }} onClick={() => setDeleting(true)}><Trash2 />{L('हटाएं', 'Delete')}</button>}
      </div>
      <ConfirmSheet open={deleting} onClose={() => setDeleting(false)} danger busy={busy} title={L('यह मतदान हटाएं?', 'Delete this poll?')}
        text={L('सवाल और परिणाम ऐप से हट जाएंगे।', 'The question and result disappear from the app.')} confirmLabel={L('हटाएं', 'Delete')} onConfirm={() => void remove()} />
    </section>
  );
}

function DraftCard({ p }: { p: P }) {
  const L = useL();
  const { tr } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function start() {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'polls', p.id), { status: 'open', updatedBy: me.uid, updatedAt: serverTimestamp() });
      toast(L('मतदान शुरू हुआ', 'Poll started'));
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await deleteDoc(doc(db, 'polls', p.id)); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  return (
    <section className="card">
      <span className="tag grey">{L('ड्राफ्ट', 'Draft')}</span>
      <div className="bold" style={{ marginTop: 8 }}>{tr(p.question)}</div>
      <div className="xs muted" style={{ marginTop: 4 }}>{p.options.map((o) => tr(o.label)).join(' · ')}</div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void start()}><Send />{L('शुरू करें', 'Start')}</button>
        {isPradhan(me) && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void remove()}><Trash2 />{L('हटाएं', 'Delete')}</button>}
      </div>
    </section>
  );
}

function NewPoll() {
  const L = useL();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const [until, setUntil] = useState(inDays(7));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function create(status: 'draft' | 'open') {
    const options = opts.map((o) => o.trim()).filter(Boolean);
    if (!q.trim()) return setErr(L('सवाल लिखें', 'Write the question'));
    if (options.length < 2) return setErr(L('कम से कम 2 विकल्प लिखें', 'Write at least 2 options'));
    if (new Set(options).size !== options.length) return setErr(L('दो विकल्प एक जैसे हैं', 'Two options are the same'));
    if (!until) return setErr(L('आखिरी तारीख चुनें', 'Choose the last day'));
    setBusy(true);
    setErr('');
    try {
      const ref = doc(collection(db, 'polls'));
      await setDoc(ref, {
        question: { hi: q.trim() }, options: options.map((l, i) => ({ id: `o${i + 1}`, label: { hi: l } })),
        status, wards: [], closesAt: dayEnd(until), outcome: null, outcomeStatus: null,
        createdAt: serverTimestamp(), updatedBy: me.uid, updatedAt: serverTimestamp(),
      });
      toast(status === 'open' ? L('मतदान शुरू हुआ', 'Poll started') : L('ड्राफ्ट सेव हुआ', 'Draft saved'));
      setQ('');
      setOpts(['', '']);
      setUntil(inDays(7));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-l" style={{ position: 'sticky', top: 96 }}>
      <div className="row" style={{ gap: 10 }}><span className="ico sm"><Plus /></span><div><div className="bold">{L('नया मतदान', 'New poll')}</div><div className="xs muted">{L('एक फ़ोन से एक वोट', 'One vote per phone')}</div></div></div>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: '14px 0 0', minWidth: 0 }}>
        <div className="field">
          <label className="lbl" htmlFor="np-q">{L('सवाल', 'Question')} <span className="req">*</span></label>
          <textarea id="np-q" className="input" style={{ minHeight: 70 }} maxLength={200} value={q} onChange={(e) => { setQ(e.target.value); setErr(''); }}
            placeholder={L('जैसे: ग्राम सभा के लिए कौन-सा समय सबसे सुविधाजनक है?', 'e.g. Which time suits you best for the Gram Sabha?')} />
        </div>
        <div className="field">
          <span className="lbl">{L('विकल्प (2 से 6)', 'Options (2 to 6)')}</span>
          {opts.map((o, i) => (
            <div key={i} className="cf-row">
              <input className="input" aria-label={L(`विकल्प ${i + 1}`, `Option ${i + 1}`)} maxLength={80} value={o} onChange={(e) => { setOpts(opts.map((x, j) => (j === i ? e.target.value : x))); setErr(''); }} />
              {opts.length > 2 && <button type="button" className="btn btn-ghost btn-sm" aria-label={L('हटाएं', 'Remove')} onClick={() => setOpts(opts.filter((_, j) => j !== i))}><X /></button>}
            </div>
          ))}
          {opts.length < 6 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpts([...opts, ''])}><Plus />{L('विकल्प जोड़ें', 'Add option')}</button>}
        </div>
        <div className="field">
          <label className="lbl" htmlFor="np-until">{L('कब तक (आखिरी दिन)', 'Until (last day)')}</label>
          <input id="np-until" className="input" type="date" min={inDays(1)} value={until} onChange={(e) => setUntil(e.target.value)} />
        </div>
      </fieldset>
      {err && <p className="err-text" role="alert">{err}</p>}
      <button className="btn btn-primary btn-block" style={{ marginTop: 8 }} disabled={busy} onClick={() => void create('open')}><Send />{L('मतदान शुरू करें', 'Start the poll')}</button>
      <button className="btn btn-ghost btn-block" style={{ marginTop: 6 }} disabled={busy} onClick={() => void create('draft')}><Save />{L('ड्राफ्ट सेव करें', 'Save as draft')}</button>
      <p className="xs muted" style={{ marginTop: 10 }}>{L('शुरू होने के बाद सवाल और विकल्प नहीं बदले जा सकते — ताकि किसी के वोट का मतलब न बदले।', 'Once started, the question and options cannot change — so no vote changes meaning.')}</p>
    </section>
  );
}

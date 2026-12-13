// One complaint (design/prototype/admin-complaint.html and admin-complaint-ward.html).
// What the member can do depends on who they are:
//   assign / reject   – complaints.assign (named) or the Pradhan (all)
//   start / resolve / note – the Pradhan or the assignee
//   reopen / delete   – the Pradhan only
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft, Camera, CircleAlert, CircleCheck, CircleX, Crown, EyeOff, Hammer, Inbox, Info, MapPin, MessageCircle,
  MessageSquarePlus, Phone, PhoneCall, RotateCcw, Send, Trash2, UserPlus, X,
} from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle, useToast } from '../../lib/hooks';
import { phoneDisplay, relDay, telHref, waHref } from '../../lib/format';
import { shrinkPhoto } from '../../lib/image';
import {
  addComplaintNote, assignComplaint, deleteComplaint, rejectComplaint, reopenComplaint, updateComplaint,
} from '../../lib/callables';
import { categoryIcon, useErrText } from '../../components/complaint';
import { canAssign, isPradhan, useMe } from '../auth';
import { useComplaint, useMembers, useNotes } from '../data';
import { upload } from '../fb';
import { useL } from '../l';
import { Avatar, ConfirmSheet, Loading, PhotoViewer, PrivatePhoto, roleText, StatusBadge, UrgentTag, useStatusText } from '../ui';
import type { Complaint, ComplaintNote, Member } from '../types';

export default function ComplaintDetail() {
  const { number = '' } = useParams();
  const L = useL();
  usePageTitle(number);
  const me = useMe();
  const c = useComplaint(number);
  if (c.loading && !c.data) return <Loading />;
  if (!c.data) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <p className="semi">{c.error ? L('यह शिकायत आपको नहीं दिखाई जा सकती।', 'You cannot view this complaint.') : L('यह शिकायत नहीं मिली (शायद हटा दी गई)।', 'Complaint not found (it may have been deleted).')}</p>
        <Link className="btn btn-outline btn-sm" style={{ marginTop: 14 }} to="/staff/complaints"><ArrowLeft />{L('सभी शिकायतें', 'All complaints')}</Link>
      </div>
    );
  }
  return <Detail c={c.data} me={me} />;
}

const REASONS: [string, string][] = [
  ['बिजली विभाग को भेजी', 'Sent to the electricity department'], ['PHED (पानी) को भेजी', 'Sent to PHED (water)'],
  ['PWD (सड़क) को भेजी', 'Sent to PWD (roads)'], ['दोहराई गई शिकायत', 'Duplicate complaint'],
  ['अधूरी जानकारी', 'Incomplete information'], ['पंचायत के दायरे से बाहर', 'Outside the panchayat’s remit'],
];

function Detail({ c, me }: { c: Complaint; me: Member }) {
  const L = useL();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const toast = useToast();
  const errText = useErrText();
  const notes = useNotes(c.number);
  const members = useMembers();
  const [viewer, setViewer] = useState<{ paths: string[]; i: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<{ where: string; text: string } | null>(null);
  const [sheet, setSheet] = useState<'reject' | 'delete' | null>(null);

  const pradhan = isPradhan(me);
  const open = c.status === 'new' || c.status === 'assigned' || c.status === 'in_progress';
  const mayAssign = canAssign(me, c.anonymous) && open;
  const mayWork = (pradhan || c.assigneeUid === me.uid) && (c.status === 'assigned' || c.status === 'in_progress');
  const mayNote = pradhan || c.assigneeUid === me.uid;
  const readOnly = !mayAssign && !mayWork && !mayNote && !pradhan;

  async function run(where: string, fn: () => Promise<unknown>, done: string) {
    setBusy(where);
    setErr(null);
    try {
      await fn();
      toast(done);
      return true;
    } catch (e) {
      setErr({ where, text: errText(e) });
      return false;
    } finally {
      setBusy(null);
    }
  }
  const errAt = (where: string) => (err?.where === where ? <p className="err-text" role="alert">{err.text}</p> : null);

  return (
    <>
      <Link className="row small semi hide-m" to="/staff/complaints" style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}><ArrowLeft style={{ width: 18 }} />{L('सभी शिकायतें', 'All complaints')}</Link>

      <div className="two" style={{ ['--aside' as string]: '400px' }}>
        <div className="stack-l">
          <section className="card card-l">
            <div className="row wrap" style={{ gap: 8 }}>
              <StatusBadge status={c.status} />
              {c.priority === 'urgent' && <UrgentTag />}
              {c.anonymous && <span className="tag"><EyeOff />{L('गुप्त', 'Anonymous')}</span>}
              {!c.verified && <span className="badge" style={{ background: '#fff3dc', color: '#7a4a00', border: '1px dashed #e8b15a' }}><CircleAlert />{L('सत्यापित नहीं', 'Not verified')}</span>}
              <span className="xs muted" style={{ marginLeft: 'auto' }}>{c.number} · {relDay(c.createdAt, lang, t, true)}</span>
            </div>
            <div className="row" style={{ marginTop: 14, alignItems: 'flex-start' }}>
              <span className="ico">{categoryIcon(c.category)}</span>
              <div>
                <h2 style={{ fontSize: 21 }}>{t(`cf.cat.${c.category}`)}</h2>
                <div className="subtle">{L(`वार्ड ${c.ward}`, `Ward ${c.ward}`)}{c.landmark ? ` · ${c.landmark}` : ''}</div>
              </div>
            </div>
            <p style={{ marginTop: 14, background: 'var(--bg)', padding: '12px 14px', borderRadius: 12, lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.description}</p>
            {c.location && (
              <a className="btn btn-outline btn-sm" style={{ marginTop: 12 }} target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${c.location.lat},${c.location.lng}`}>
                <MapPin />{L('नक्शे पर देखें', 'View on map')}
              </a>
            )}
            {c.photos.length > 0 && (
              <div className="photo-grid" style={{ marginTop: 12 }}>
                {c.photos.map((p, i) => (
                  <button key={p} onClick={() => setViewer({ paths: c.photos, i })} aria-label={L(`फोटो ${i + 1}`, `Photo ${i + 1}`)}><PrivatePhoto path={p} /></button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="bold" style={{ marginBottom: 12 }}>{L('शिकायतकर्ता', 'Filed by')}</div>
            {c.anonymous || !c.complainant ? (
              <div className="row"><span className="ico sm"><EyeOff /></span><div className="subtle">{L('गुप्त शिकायत — नाम और नंबर सहेजा नहीं गया। शिकायतकर्ता से संपर्क नहीं हो सकता।', 'Anonymous — no name or number was kept. The filer cannot be contacted.')}</div></div>
            ) : (
              <>
                <div className="row">
                  <Avatar name={c.complainant.name} seed={c.complainant.phone} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}><div className="semi">{c.complainant.name}</div><div className="small muted">{phoneDisplay(c.complainant.phone)}</div></div>
                  <a className="call-btn" href={telHref(c.complainant.phone)} aria-label={L('कॉल', 'Call')}><Phone /></a>
                  <a className="call-btn wa" href={waHref(c.complainant.phone)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><MessageCircle /></a>
                </div>
                {!c.verified && (
                  <div className="alert" style={{ marginTop: 14, background: 'var(--st-pending-bg)', borderColor: '#f1d29c', color: '#6b3f00' }}>
                    <div className="ico" style={{ width: 32, height: 32, background: 'var(--st-pending)' }}><PhoneCall /></div>
                    <div className="small">{L('यह शिकायत बिना WhatsApp कोड के दर्ज हुई है। काम शुरू करने से पहले इस नंबर पर कॉल करके पुष्टि करें, फिर नोट लिखें।', 'Filed without a WhatsApp code. Call this number to confirm before starting work, then add a note.')}</div>
                  </div>
                )}
              </>
            )}
          </section>

          {c.status === 'resolved' && c.resolution && (
            <section className="card" style={{ borderColor: 'var(--green-200)' }}>
              <div className="bold" style={{ marginBottom: 8 }}><CircleCheck className="i-inline" style={{ color: 'var(--green-700)', width: 18, height: 18 }} /> {L('हल हुई', 'Resolved')} · {relDay(c.resolution.at, lang, t, true)}</div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{c.resolution.note}</p>
              {c.resolution.photos.length > 0 && (
                <div className="photo-grid" style={{ marginTop: 10 }}>
                  {c.resolution.photos.map((p, i) => <button key={p} onClick={() => setViewer({ paths: c.resolution!.photos, i })}><PrivatePhoto path={p} /></button>)}
                </div>
              )}
            </section>
          )}
          {c.status === 'rejected' && c.rejection && (
            <section className="card" style={{ borderColor: '#f3cbbd' }}>
              <div className="bold" style={{ marginBottom: 6 }}><CircleX className="i-inline" style={{ color: 'var(--st-rejected)', width: 18, height: 18 }} /> {L('अस्वीकार', 'Rejected')} · {relDay(c.rejection.at, lang, t, true)}</div>
              <p>{c.rejection.reason}</p>
            </section>
          )}

          <History c={c} notes={notes.data} />
        </div>

        <aside className="stack-l" style={{ position: 'sticky', top: 96 }}>
          {mayAssign && <AssignCard c={c} members={members.data} busy={busy === 'assign'} error={errAt('assign')}
            onAssign={(uid, priority, note) => run('assign', () => assignComplaint({ number: c.number, assigneeUid: uid, priority, note }), L('शिकायत सौंपी गई', 'Complaint assigned'))} />}

          {mayWork && <WorkCard c={c} busy={busy} error={errAt('work')}
            onStart={() => run('work', () => updateComplaint({ number: c.number, status: 'in_progress' }), L('काम शुरू दर्ज हुआ', 'Marked as in progress'))}
            onResolve={async (note, photos) => run('work', async () => {
              const paths = await Promise.all(photos.map((b, i) => upload(`complaints/${c.number}/resolution/${Date.now()}-${i}.jpg`, b, 'image/jpeg')));
              await updateComplaint({ number: c.number, status: 'resolved', note, resolutionPhotos: paths });
            }, L('शिकायत हल दर्ज हुई', 'Marked as resolved'))} />}

          {mayNote && <NoteCard busy={busy === 'note'} error={errAt('note')}
            onSave={(text) => run('note', () => addComplaintNote({ number: c.number, text }), L('नोट सेव हुआ', 'Note saved'))} />}

          {mayAssign && (
            <section className="card">
              <div className="bold" style={{ marginBottom: 6 }}><CircleX className="i-inline" style={{ color: 'var(--st-rejected)', width: 18, height: 18 }} /> {L('अस्वीकार करें / दूसरे विभाग को', 'Reject / send to another department')}</div>
              <p className="xs muted" style={{ marginBottom: 10 }}>{L('कारण ग्राम सभा रिपोर्ट में दिखेगा', 'The reason appears in the Gram Sabha report')}</p>
              <button className="btn btn-outline btn-block btn-sm" onClick={() => setSheet('reject')}><CircleX />{L('कारण चुनकर अस्वीकार करें', 'Choose a reason and reject')}</button>
            </section>
          )}

          {pradhan && !open && <ReopenCard c={c} members={members.data} busy={busy === 'reopen'} error={errAt('reopen')}
            onReopen={(note, uid) => run('reopen', () => reopenComplaint({ number: c.number, note, assigneeUid: uid || undefined }), L('शिकायत दोबारा खोली गई', 'Complaint reopened'))} />}

          {readOnly && (
            <div className="alert info" style={{ padding: '10px 14px' }}>
              <div className="ico" style={{ width: 30, height: 30 }}><Info /></div>
              <div className="xs">{L('आप केवल अपने को सौंपी गई शिकायत बदल सकते हैं। यह शिकायत आप देख सकते हैं, बदल नहीं सकते।', 'You can only change complaints assigned to you. You can view this one but not change it.')}</div>
            </div>
          )}

          {pradhan && (
            <div className="row-between" style={{ padding: '0 4px' }}>
              <span className="xs muted row" style={{ gap: 4 }}><Crown style={{ width: 14 }} />{L('केवल प्रधान · कारण दर्ज होगा', 'Pradhan only · reason is logged')}</span>
              <button className="btn btn-sm" style={{ color: 'var(--st-rejected)', background: 'var(--st-rejected-bg)' }} onClick={() => setSheet('delete')}><Trash2 />{L('शिकायत हटाएं', 'Delete complaint')}</button>
            </div>
          )}
        </aside>
      </div>

      <RejectSheet open={sheet === 'reject'} onClose={() => setSheet(null)} busy={busy === 'reject'} error={err?.where === 'reject' ? err.text : undefined}
        onReject={async (reason) => { if (await run('reject', () => rejectComplaint({ number: c.number, reason }), L('शिकायत अस्वीकार की गई', 'Complaint rejected'))) setSheet(null); }} />
      <ConfirmSheet open={sheet === 'delete'} onClose={() => setSheet(null)} danger needReason busy={busy === 'delete'} error={err?.where === 'delete' ? err.text : undefined}
        title={L(`शिकायत ${c.number} हटाएं?`, `Delete complaint ${c.number}?`)}
        text={L('शिकायत, उसके नोट और फोटो हमेशा के लिए हट जाएंगे। केवल गलत या आपत्तिजनक शिकायत हटाएं — बाकी को अस्वीकार करें।', 'The complaint, its notes and photos are removed for good. Delete only wrong or abusive complaints — reject the rest.')}
        confirmLabel={L('हमेशा के लिए हटाएं', 'Delete for good')}
        onConfirm={async (reason) => { if (await run('delete', () => deleteComplaint({ number: c.number, reason }), L('शिकायत हटाई गई', 'Complaint deleted'))) navigate('/staff/complaints', { replace: true }); }} />
      <PhotoViewer paths={viewer?.paths ?? []} index={viewer ? viewer.i : null} onClose={() => setViewer(null)} />
    </>
  );
}

function History({ c, notes }: { c: Complaint; notes: ComplaintNote[] }) {
  const L = useL();
  const { t, lang } = useLang();
  const status = useStatusText();
  const label = (n: ComplaintNote) => {
    switch (n.type) {
      case 'assign': return n.from ? L(`${n.from} से ${n.to} को सौंपी`, `Reassigned from ${n.from} to ${n.to}`) : L(`${n.to} को सौंपी`, `Assigned to ${n.to}`);
      case 'status': return L(`स्थिति: ${status(n.to as Complaint['status'])}`, `Status: ${status(n.to as Complaint['status'])}`);
      case 'reject': return L('अस्वीकार की गई', 'Rejected');
      case 'reopen': return L('दोबारा खोली गई', 'Reopened');
      default: return L('नोट', 'Note');
    }
  };
  const icon = (n: ComplaintNote) => ({ assign: <UserPlus />, status: n.to === 'resolved' ? <CircleCheck /> : <Hammer />, reject: <CircleX />, reopen: <RotateCcw />, note: <MessageSquarePlus /> })[n.type];
  return (
    <section className="card">
      <div className="bold" style={{ marginBottom: 14 }}>{L('इतिहास', 'History')} <span className="xs muted" style={{ fontWeight: 500 }}>· {L('केवल पंचायत टीम को दिखता है', 'visible to the panchayat team only')}</span></div>
      <div className="timeline">
        <div className="tl done">
          <span className="dot"><Inbox /></span>
          <div><div className="t">{L('शिकायत मिली', 'Complaint received')}</div><div className="d">{relDay(c.createdAt, lang, t, true)} · {c.verified ? L('WhatsApp कोड से सत्यापित', 'verified by WhatsApp code') : L('बिना कोड', 'without a code')}</div></div>
        </div>
        {notes.map((n, i) => (
          <div key={n.id} className={`tl ${i === notes.length - 1 && c.status !== 'resolved' && c.status !== 'rejected' ? 'now' : 'done'}`}>
            <span className="dot">{icon(n)}</span>
            <div style={{ minWidth: 0 }}>
              <div className="t">{label(n)} — {n.by.name}</div>
              <div className="d">{relDay(n.at, lang, t, true)}</div>
              {n.text && n.type !== 'status' && <div className="n" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.text}</div>}
              {n.type === 'status' && n.text && n.text !== status(n.to as Complaint['status']) && <div className="n" style={{ whiteSpace: 'pre-wrap' }}>{n.text}</div>}
            </div>
          </div>
        ))}
        {c.status === 'new' && (
          <div className="tl"><span className="dot"><UserPlus /></span><div><div className="t" style={{ color: 'var(--ink-3)' }}>{L('किसी को सौंपी नहीं गई', 'Not assigned yet')}</div></div></div>
        )}
      </div>
    </section>
  );
}

function AssignCard({ c, members, busy, error, onAssign }: {
  c: Complaint; members: Member[]; busy: boolean; error: ReactNode;
  onAssign: (uid: string, priority: 'normal' | 'urgent', note: string) => Promise<boolean>;
}) {
  const L = useL();
  const active = members.filter((m) => m.active)
    .sort((a, b) => Number(b.ward === c.ward) - Number(a.ward === c.ward));
  const [uid, setUid] = useState(c.assigneeUid ?? '');
  const [priority, setPriority] = useState<'normal' | 'urgent'>(c.priority);
  const [note, setNote] = useState('');
  useEffect(() => { if (!uid && active[0]?.ward === c.ward) setUid(active[0].uid); }, [active, uid, c.ward]);
  return (
    <section className="card">
      <div className="bold" style={{ marginBottom: 12 }}><UserPlus className="i-inline" style={{ width: 18, height: 18, color: 'var(--green-700)' }} /> {c.assigneeUid ? L('दोबारा सौंपें', 'Reassign') : L('काम सौंपें', 'Assign')}</div>
      <div className="field">
        <label className="lbl small" htmlFor="as-who">{L('किसे सौंपें', 'Assign to')}</label>
        <select id="as-who" className="input" value={uid} onChange={(e) => setUid(e.target.value)}>
          <option value="">{L('सदस्य चुनें', 'Choose a member')}</option>
          {active.map((m) => <option key={m.uid} value={m.uid}>{m.name} · {roleText(m, L)}</option>)}
        </select>
        <div className="hint">{L(`वार्ड ${c.ward} के पंच सबसे ऊपर दिखते हैं`, `Ward ${c.ward} members are listed first`)}</div>
        {c.anonymous && <div className="hint" style={{ color: 'var(--st-pending)' }}>{L('सौंपने पर यह गुप्त शिकायत उस सदस्य को भी दिखेगी।', 'Once assigned, this anonymous complaint is visible to that member.')}</div>}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <span className="lbl small">{L('प्राथमिकता', 'Priority')}</span>
        <div className="seg">
          <button type="button" className={priority === 'normal' ? 'on' : ''} onClick={() => setPriority('normal')}>{L('सामान्य', 'Normal')}</button>
          <button type="button" className={priority === 'urgent' ? 'on' : ''} onClick={() => setPriority('urgent')}>{L('ज़रूरी', 'Urgent')}</button>
        </div>
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="lbl small" htmlFor="as-note">{L('नोट', 'Note')} <span className="xs muted">{L('(वैकल्पिक, केवल टीम को)', '(optional, team only)')}</span></label>
        <textarea id="as-note" className="input small" style={{ minHeight: 64 }} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      </div>
      <p className="xs muted" style={{ marginTop: 8 }}>{L('सौंपे गए सदस्य को नोटिफिकेशन जाएगा।', 'The member gets a notification.')}</p>
      {error}
      <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} disabled={!uid || busy}
        onClick={async () => { if (await onAssign(uid, priority, note.trim())) setNote(''); }}>
        <Send />{busy ? L('सौंपा जा रहा है…', 'Assigning…') : L('सौंपें', 'Assign')}
      </button>
    </section>
  );
}

function WorkCard({ c, busy, error, onStart, onResolve }: {
  c: Complaint; busy: string | null; error: ReactNode; onStart: () => void; onResolve: (note: string, photos: Blob[]) => Promise<boolean>;
}) {
  const L = useL();
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  async function add(files: FileList | null) {
    for (const f of Array.from(files ?? []).slice(0, 3 - photos.length)) {
      try {
        const blob = await shrinkPhoto(f);
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        setPhotos((p) => [...p, { blob, url }].slice(0, 3));
      } catch { /* not an image */ }
    }
  }
  return (
    <section className="card" style={{ borderColor: 'var(--green-200)' }}>
      {c.status === 'assigned' && (
        <>
          <div className="bold" style={{ marginBottom: 6 }}>{L('काम शुरू हुआ?', 'Work started?')}</div>
          <button className="btn btn-outline btn-block btn-sm" onClick={onStart} disabled={!!busy}><Hammer />{L('"काम जारी" करें', 'Mark "in progress"')}</button>
          <div className="divider" />
        </>
      )}
      <div className="bold" style={{ marginBottom: 6 }}><CircleCheck className="i-inline" style={{ width: 18, height: 18, color: 'var(--green-700)' }} /> {L('काम पूरा हुआ?', 'Work done?')}</div>
      <p className="xs muted" style={{ marginBottom: 12 }}>{L('"हल हुआ" करने पर प्रधान को नोटिफिकेशन जाएगा', 'The Pradhan is notified when you mark it resolved')}</p>
      <div className="field">
        <span className="lbl small">{L('काम के बाद की फोटो', 'Photos after the work')} <span className="xs muted">{L('(वैकल्पिक, अधिकतम 3)', '(optional, up to 3)')}</span></span>
        {photos.length < 3 && (
          <label className="upload" style={{ padding: 12 }}>
            <input type="file" accept="image/*" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
            <span className="ico sm" style={{ background: '#fff' }}><Camera /></span><div className="small semi">{L('फोटो खींचें या चुनें', 'Take or choose a photo')}</div>
          </label>
        )}
        {photos.length > 0 && (
          <div className="thumbs">
            {photos.map((p, i) => (
              <div className="thumb" key={p.url} style={{ width: 70, height: 70 }}>
                <img src={p.url} alt="" />
                <button type="button" className="x" onClick={() => setPhotos(photos.filter((_, k) => k !== i))} aria-label={L('हटाएं', 'Remove')}><X /></button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="lbl small" htmlFor="res-note">{L('क्या किया गया', 'What was done')} <span className="req">*</span></label>
        <textarea id="res-note" className="input small" style={{ minHeight: 64 }} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error}
      <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} disabled={!!busy || note.trim().length < 3}
        onClick={async () => { if (await onResolve(note.trim(), photos.map((p) => p.blob))) { setNote(''); setPhotos([]); } }}>
        <CircleCheck />{busy === 'work' ? L('सेव हो रहा है…', 'Saving…') : L('हल हुआ', 'Resolved')}
      </button>
    </section>
  );
}

function NoteCard({ busy, error, onSave }: { busy: boolean; error: ReactNode; onSave: (text: string) => Promise<boolean> }) {
  const L = useL();
  const [text, setText] = useState('');
  return (
    <section className="card">
      <div className="bold" style={{ marginBottom: 10 }}>{L('नोट जोड़ें', 'Add a note')}</div>
      <textarea className="input small" style={{ minHeight: 70 }} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)}
        placeholder={L('क्या काम हुआ, क्या बाकी है…', 'What was done, what is left…')} aria-label={L('नोट', 'Note')} />
      {error}
      <button className="btn btn-outline btn-block btn-sm" style={{ marginTop: 10 }} disabled={busy || !text.trim()}
        onClick={async () => { if (await onSave(text.trim())) setText(''); }}>
        <MessageSquarePlus />{L('नोट सेव करें', 'Save note')}
      </button>
    </section>
  );
}

function ReopenCard({ c, members, busy, error, onReopen }: {
  c: Complaint; members: Member[]; busy: boolean; error: ReactNode; onReopen: (note: string, uid: string) => Promise<boolean>;
}) {
  const L = useL();
  const [note, setNote] = useState('');
  const [uid, setUid] = useState(c.assigneeUid ?? '');
  return (
    <section className="card">
      <div className="bold" style={{ marginBottom: 10 }}><RotateCcw className="i-inline" style={{ width: 18, height: 18 }} /> {L('दोबारा खोलें', 'Reopen')}</div>
      <select className="input" value={uid} onChange={(e) => setUid(e.target.value)} aria-label={L('किसे सौंपें', 'Assign to')}>
        <option value="">{L('किसी को नहीं (नई)', 'Nobody (new)')}</option>
        {members.filter((m) => m.active).map((m) => <option key={m.uid} value={m.uid}>{m.name} · {roleText(m, L)}</option>)}
      </select>
      <textarea className="input small" style={{ minHeight: 64, marginTop: 10 }} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)}
        placeholder={L('क्यों दोबारा खोल रहे हैं…', 'Why are you reopening it…')} aria-label={L('कारण', 'Reason')} />
      {error}
      <button className="btn btn-outline btn-block btn-sm" style={{ marginTop: 10 }} disabled={busy || note.trim().length < 3} onClick={() => void onReopen(note.trim(), uid)}>
        <RotateCcw />{L('दोबारा खोलें', 'Reopen')}
      </button>
    </section>
  );
}

function RejectSheet({ open, onClose, busy, error, onReject }: { open: boolean; onClose: () => void; busy: boolean; error?: string; onReject: (reason: string) => void }) {
  const L = useL();
  const [pick, setPick] = useState<number | null>(null);
  const [extra, setExtra] = useState('');
  useEffect(() => { if (open) { setPick(null); setExtra(''); } }, [open]);
  const reason = [pick != null ? L(...REASONS[pick]) : '', extra.trim()].filter(Boolean).join(' — ');
  return (
    <ConfirmSheet open={open} onClose={onClose} busy={busy} error={error} danger
      title={L('शिकायत अस्वीकार करें', 'Reject complaint')} text={L('कारण ग्राम सभा रिपोर्ट में दिखेगा।', 'The reason appears in the Gram Sabha report.')}
      confirmLabel={L('अस्वीकार करें', 'Reject')} onConfirm={() => reason.length >= 3 && onReject(reason)}>
      <div className="reason" style={{ marginTop: 12 }}>
        {REASONS.map((r, i) => <button key={r[0]} type="button" className={`chip${pick === i ? ' on' : ''}`} onClick={() => setPick(pick === i ? null : i)}>{L(...r)}</button>)}
      </div>
      <textarea className="input small" style={{ minHeight: 64, marginTop: 10 }} value={extra} maxLength={200} onChange={(e) => setExtra(e.target.value)}
        placeholder={L('और जानकारी (वैकल्पिक)', 'More detail (optional)')} aria-label={L('और जानकारी', 'More detail')} />
      {reason.length < 3 && <p className="xs muted" style={{ marginTop: 6 }}>{L('कारण चुनें या लिखें', 'Choose or write a reason')}</p>}
    </ConfirmSheet>
  );
}

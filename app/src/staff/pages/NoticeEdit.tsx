// Write or change a notice (design/prototype/admin-notice.html): Hindi text (English optional),
// category, wards, voice recording, photos/PDFs, date and place, push notification, pin.
// Saved straight to Firestore; the rules check who may write and what the notice may hold.
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  BellRing, CalendarClock, ExternalLink, FileText, Image as ImageIcon, Info, KeyRound, Languages, Mic, Paperclip,
  Pin, Save, Send, Square, Trash2, Upload, Undo2,
} from 'lucide-react';
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, publicFileUrl } from '../../lib/firebase';
import { useLang } from '../../lib/i18n';
import { useNotice, useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { shrinkPhoto } from '../../lib/image';
import { whatsappShare } from '../../lib/share';
import { noticeMeta } from '../../components/ui';
import { useErrText } from '../../components/complaint';
import type { Notice, NoticeCategory } from '../../types';
import { can, isPradhan, useMe } from '../auth';
import { upload } from '../fb';
import { useL } from '../l';
import { audioKind, clock, useRecorder } from '../recorder';
import { ConfirmSheet, Loading, NoPermission } from '../ui';
import { i18n, i18nOrNull, inputTs, localInput, mb, safeName, tsInput } from '../util';

const CATS: NoticeCategory[] = ['urgent', 'gramsabha', 'scheme', 'camp', 'water', 'electricity', 'general'];
const MAX_FILES = 5;

export default function NoticeEdit() {
  const { id } = useParams();
  const L = useL();
  const me = useMe();
  const live = useNotice(id);
  usePageTitle(id ? L('सूचना बदलें', 'Edit notice') : L('नई सूचना', 'New notice'));
  if (!can(me, 'notices.post')) return <NoPermission />;
  if (id && live.loading && !live.data) return <Loading />;
  if (id && !live.data) {
    return (
      <div className="card card-l">
        <div className="bold">{L('यह सूचना नहीं मिली', 'Notice not found')}</div>
        <Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/notices">{L('सभी सूचनाएं', 'All notices')}</Link>
      </div>
    );
  }
  return <Editor key={id ?? 'new'} initial={id ? live.data : null} />;
}

function Editor({ initial }: { initial: Notice | null }) {
  const L = useL();
  const { t } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const navigate = useNavigate();
  const village = useVillage();
  const wardCount = village.data?.wardCount ?? 11;

  const [docId] = useState(() => initial?.id ?? doc(collection(db, 'notices')).id);
  const mineOrPradhan = !initial || isPradhan(me) || initial.createdBy === me.uid;
  const isBox = initial?.category === 'box';
  const editable = mineOrPradhan && !isBox;
  const wasPublished = initial?.status === 'published';

  const [titleHi, setTitleHi] = useState(initial?.title.hi ?? '');
  const [titleEn, setTitleEn] = useState(initial?.title.en ?? '');
  const [bodyHi, setBodyHi] = useState(initial?.body.hi ?? '');
  const [bodyEn, setBodyEn] = useState(initial?.body.en ?? '');
  const [showEn, setShowEn] = useState(!!(initial?.title.en || initial?.body.en));
  const [category, setCategory] = useState<NoticeCategory>(initial?.category ?? 'general');
  const [wards, setWards] = useState<number[]>(initial?.wards ?? []);
  const [source, setSource] = useState(initial?.source?.hi ?? '');
  const [audioPath, setAudioPath] = useState<string | null>(initial?.audioPath ?? null);
  const [attachments, setAttachments] = useState<Notice['attachments']>(initial?.attachments ?? []);
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [notify, setNotify] = useState(initial?.notify ?? true);
  const [expires, setExpires] = useState(tsInput(initial?.expiresAt));
  const [hasEvent, setHasEvent] = useState(!!initial?.event);
  const [evAt, setEvAt] = useState(tsInput(initial?.event?.at));
  const [evEnd, setEvEnd] = useState(tsInput(initial?.event?.endAt));
  const [evPlace, setEvPlace] = useState(initial?.event?.place.hi ?? '');
  const [evChair, setEvChair] = useState(initial?.event?.chair?.hi ?? '');

  const [uploading, setUploading] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const [deleting, setDeleting] = useState(false);
  // A fixed field clears the old message.
  useEffect(() => { setBad({}); setErr(''); }, [titleHi, bodyHi, evAt, evEnd, evPlace, hasEvent]);

  // ---------- audio ----------
  async function saveAudio(blob: Blob) {
    const kind = audioKind(blob.type);
    if (!kind) return setErr(L('यह ऑडियो फ़ाइल नहीं चलेगी। MP3, M4A, OGG या WebM चुनें।', 'This audio file is not supported. Choose MP3, M4A, OGG or WebM.'));
    if (blob.size > 5 * 1024 * 1024) return setErr(L(`ऑडियो 5 MB से छोटा हो (यह ${mb(blob.size)} है)`, `Audio must be under 5 MB (this is ${mb(blob.size)})`));
    setErr('');
    setUploading('audio');
    try {
      setAudioPath(await upload(`public/notices/${docId}/audio-${Date.now()}.${kind.ext}`, blob, kind.contentType));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setUploading('');
    }
  }
  const rec = useRecorder((b) => void saveAudio(b));

  // ---------- photos and PDFs ----------
  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setErr('');
    const room = MAX_FILES - attachments.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) setErr(L(`ज़्यादा से ज़्यादा ${MAX_FILES} फ़ाइलें`, `At most ${MAX_FILES} files`));
    setUploading('files');
    try {
      const added: Notice['attachments'] = [];
      for (const [i, f] of list.entries()) {
        const stamp = `${Date.now()}-${i}`;
        if (f.type === 'application/pdf') {
          if (f.size > 5 * 1024 * 1024) { setErr(L(`"${f.name}" 5 MB से बड़ी है`, `"${f.name}" is over 5 MB`)); continue; }
          const path = await upload(`public/notices/${docId}/${stamp}-${safeName(f.name)}.pdf`, f, 'application/pdf');
          added.push({ path, name: f.name, type: 'pdf', size: f.size });
        } else if (f.type.startsWith('image/')) {
          const small = await shrinkPhoto(f);
          const path = await upload(`public/notices/${docId}/${stamp}-${safeName(f.name)}.jpg`, small, 'image/jpeg');
          added.push({ path, name: f.name, type: 'jpg', size: small.size });
        } else {
          setErr(L(`"${f.name}": केवल फोटो या PDF`, `"${f.name}": photos or PDFs only`));
        }
      }
      setAttachments((a) => [...a, ...added]);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setUploading('');
    }
  }

  // ---------- save ----------
  function check(publish: boolean): boolean {
    const b: Record<string, boolean> = {};
    if (!titleHi.trim()) b.title = true;
    if (publish && !bodyHi.trim()) b.body = true;
    if (hasEvent && (!evAt || !evPlace.trim())) b.event = true;
    if (hasEvent && evAt && evEnd && new Date(evEnd) <= new Date(evAt)) b.event = true;
    setBad(b);
    if (Object.keys(b).length) {
      setErr(b.title ? L('शीर्षक लिखें', 'Write a title') : b.body ? L('प्रकाशित करने से पहले विवरण लिखें', 'Write the details before publishing')
        : L('कार्यक्रम की तारीख, समय और जगह जांचें', 'Check the date, time and place'));
      return false;
    }
    return true;
  }

  async function save(status: 'draft' | 'published') {
    if (!check(status === 'published')) return;
    setBusy(true);
    setErr('');
    const firstPublish = status === 'published' && !wasPublished;
    try {
      await setDoc(doc(db, 'notices', docId), {
        title: i18n(titleHi, showEn ? titleEn : ''),
        body: i18n(bodyHi, showEn ? bodyEn : ''),
        category,
        wards: [...wards].sort((a, b) => a - b),
        audioPath,
        attachments,
        pinned,
        status,
        notify,
        publishedAt: wasPublished && status === 'published' ? initial!.publishedAt : serverTimestamp(),
        expiresAt: inputTs(expires),
        event: hasEvent ? {
          at: inputTs(evAt), endAt: inputTs(evEnd), place: i18n(evPlace),
          chair: category === 'gramsabha' ? i18nOrNull(evChair) : null,
        } : null,
        source: i18nOrNull(source),
        createdBy: initial?.createdBy ?? me.uid,
        createdAt: initial?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast(firstPublish ? (notify ? L('सूचना प्रकाशित हुई, नोटिफिकेशन भेजा जा रहा है', 'Published; sending the notification') : L('सूचना प्रकाशित हुई', 'Notice published'))
        : status === 'draft' ? L('ड्राफ्ट सेव हुआ', 'Draft saved') : L('बदलाव सेव हुए', 'Changes saved'));
      if (!initial) navigate(`/staff/notices/${docId}`, { replace: true });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'notices', docId));
      toast(L('सूचना हटाई गई', 'Notice deleted'));
      navigate('/staff/notices', { replace: true });
    } catch (e) {
      setErr(errText(e));
      setDeleting(false);
    } finally {
      setBusy(false);
    }
  }

  // ---------- preview text ----------
  const plainBody = bodyHi.replace(/\*\*/g, '').replace(/^- /gm, '• ').trim();
  const shownTitle = titleHi.trim() || L('शीर्षक यहां दिखेगा', 'The title shows here');
  const link = `${location.origin}/notices/${docId}`;
  const waText = `*ग्राम पंचायत अचरोल — ${category === 'urgent' ? 'ज़रूरी ' : ''}सूचना*\n${titleHi.trim()}\n\n${plainBody.length > 400 ? `${plainBody.slice(0, 400)}…` : plainBody}`;
  const wardText = wards.length ? L(`वार्ड ${wards.join(', ')}`, `ward ${wards.join(', ')}`) : L('सभी वार्ड', 'all wards');
  const toggleWard = (w: number) => setWards((ws) => (ws.includes(w) ? ws.filter((x) => x !== w) : [...ws, w]));

  return (
    <div className="two" style={{ ['--aside' as string]: '360px' }}>
      <form className="card card-l" onSubmit={(e) => e.preventDefault()} noValidate>
        {!initial && !isPradhan(me) && (
          <div className="alert info" style={{ marginBottom: 18, padding: '10px 14px' }}>
            <div className="ico" style={{ width: 30, height: 30 }}><KeyRound /></div>
            <div className="xs">{L('आप सूचना पोस्ट कर सकते हैं — यह अनुमति प्रधान ने दी है। आप अपनी सूचनाएं बदल सकते हैं; हटाना केवल प्रधान कर सकते हैं।', 'You can post notices — the Pradhan gave you this permission. You can change your own notices; only the Pradhan can delete them.')}</div>
          </div>
        )}
        {!editable && (
          <div className="alert info" style={{ marginBottom: 18 }}>
            <div className="ico"><Info /></div>
            <div className="small">{isBox
              ? <>{L('यह सूचना शिकायत पेटी खुलने पर अपने-आप बनी है। इसे ', 'This notice was made automatically when the box opened. Change it from the ')}<Link to="/staff/box" className="semi">{L('शिकायत पेटी', 'complaint box')}</Link>{L(' पेज से बदलें।', ' page.')}</>
              : L('यह सूचना किसी और ने लिखी है। इसे वही या प्रधान बदल सकते हैं।', 'Someone else wrote this notice. Only they or the Pradhan can change it.')}</div>
          </div>
        )}
        <fieldset disabled={!editable || busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="field">
            <label className="lbl" htmlFor="nt-title">{L('शीर्षक', 'Title')} <span className="req">*</span></label>
            <input id="nt-title" className="input" maxLength={150} value={titleHi} aria-invalid={bad.title || undefined}
              onChange={(e) => setTitleHi(e.target.value)} placeholder={L('जैसे: वार्ड 3 में कल पानी बंद रहेगा', 'e.g. No water in ward 3 tomorrow')} />
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <span className="lbl">{L('श्रेणी', 'Category')}</span>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {CATS.map((c) => (
                <button key={c} type="button" className={`chip${category === c ? ' on' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>
                  {noticeMeta[c].icon}{t(`notice.cat.${c}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <label className="lbl" htmlFor="nt-body">{L('विवरण', 'Details')} <span className="req">*</span></label>
            <textarea id="nt-body" className="input" style={{ minHeight: 150, lineHeight: 1.7 }} maxLength={5000} value={bodyHi} aria-invalid={bad.body || undefined}
              onChange={(e) => setBodyHi(e.target.value)} />
            <div className="row-between hint">
              <span>{L('**शब्द** = मोटे अक्षर · "- " से सूची · खाली लाइन से नया पैरा', '**word** = bold · "- " for a list · blank line for a new paragraph')}</span>
              <span>{bodyHi.length} / 5000</span>
            </div>
          </div>

          <button type="button" className="link-btn row small semi" style={{ gap: 6, marginTop: 6 }} onClick={() => setShowEn(!showEn)} aria-expanded={showEn}>
            <Languages style={{ width: 16 }} />{showEn ? L('अंग्रेज़ी हटाएं', 'Remove English') : L('अंग्रेज़ी में भी लिखें (वैकल्पिक)', 'Also write in English (optional)')}
          </button>
          {showEn && (
            <div className="stack" style={{ marginTop: 10 }}>
              <input className="input" aria-label="Title in English" maxLength={150} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="Title in English" />
              <textarea className="input" aria-label="Details in English" style={{ minHeight: 100 }} maxLength={5000} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} placeholder="Details in English" />
              <span className="hint">{L('खाली छोड़ें तो अंग्रेज़ी वालों को भी हिंदी दिखेगी।', 'Left empty, English readers see the Hindi.')}</span>
            </div>
          )}

          <div className="field" style={{ marginTop: 16 }}>
            <span className="lbl">{L('ऑडियो सूचना', 'Audio notice')} <span className="subtle">{L('(जो पढ़ नहीं सकते उनके लिए)', '(for people who cannot read)')}</span></span>
            {rec.state === 'recording' ? (
              <div className="rec">
                <button type="button" className="stop" onClick={rec.stop} aria-label={L('रिकॉर्डिंग रोकें', 'Stop recording')}><Square /></button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row small semi" style={{ gap: 6, color: 'var(--terracotta-600)' }}><span className="pulse red" />{L('रिकॉर्डिंग चल रही है…', 'Recording…')}</div>
                  <div className="xs muted">{L('ज़्यादा से ज़्यादा 3 मिनट', 'Up to 3 minutes')}</div>
                </div>
                <span className="semi" style={{ color: 'var(--terracotta-600)' }}>{clock(rec.seconds)}</span>
              </div>
            ) : audioPath ? (
              <div className="audio">
                <audio controls preload="metadata" src={publicFileUrl(audioPath)} style={{ flex: 1, minWidth: 0 }} />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAudioPath(null)}><Trash2 />{L('हटाएं', 'Remove')}</button>
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 10 }}>
                {rec.supported && (
                  <button type="button" className="btn btn-outline" onClick={() => void rec.start()} disabled={rec.state === 'asking' || uploading === 'audio'}>
                    <Mic />{uploading === 'audio' ? L('अपलोड हो रहा है…', 'Uploading…') : L('बोलकर रिकॉर्ड करें', 'Record')}
                  </button>
                )}
                <label className="btn btn-ghost">
                  <Upload />{L('ऑडियो फ़ाइल चुनें', 'Choose an audio file')}
                  <input type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void saveAudio(f); }} />
                </label>
              </div>
            )}
            {rec.state === 'denied' && <p className="err-text">{L('माइक की अनुमति नहीं मिली। ब्राउज़र की सेटिंग में माइक चालू करें।', 'Microphone permission was refused. Allow it in the browser settings.')}</p>}
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <span className="lbl">{L('फोटो / PDF जोड़ें', 'Add photos / PDFs')} <span className="subtle">({attachments.length}/{MAX_FILES})</span></span>
            {attachments.map((a) => (
              <div key={a.path} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line-2)' }}>
                <span className={`ico sm ${a.type === 'pdf' ? 'red' : 'blue'}`}>{a.type === 'pdf' ? <FileText /> : <ImageIcon />}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <a className="semi small" href={publicFileUrl(a.path)} target="_blank" rel="noreferrer" style={{ wordBreak: 'break-all' }}>{a.name}</a>
                  <div className="xs muted">{a.type.toUpperCase()}{a.size ? ` · ${mb(a.size)}` : ''}</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={L('हटाएं', 'Remove')} onClick={() => setAttachments((l) => l.filter((x) => x.path !== a.path))}><Trash2 /></button>
              </div>
            ))}
            {attachments.length < MAX_FILES && (
              <label className="upload" style={{ padding: 14, marginTop: attachments.length ? 10 : 0 }}>
                <span className="ico sm" style={{ background: '#fff' }}><Paperclip /></span>
                <div className="small semi">{uploading === 'files' ? L('अपलोड हो रहा है…', 'Uploading…') : L('फाइल चुनें', 'Choose files')}</div>
                <div className="xs muted">{L('फोटो या PDF, PDF 5 MB तक', 'Photos or PDFs, PDF up to 5 MB')}</div>
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple disabled={!!uploading}
                  onChange={(e) => { const f = e.target.files; void addFiles(f).then(() => { e.target.value = ''; }); }} />
              </label>
            )}
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <span className="lbl">{L('किस वार्ड के लिए', 'For which wards')}</span>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={`chip${wards.length === 0 ? ' on' : ''}`} onClick={() => setWards([])}>{L('सभी वार्ड', 'All wards')}</button>
              {Array.from({ length: wardCount }, (_, i) => i + 1).map((w) => (
                <button key={w} type="button" className={`chip${wards.includes(w) ? ' on' : ''}`} aria-pressed={wards.includes(w)} onClick={() => toggleWard(w)}>
                  {L(`वार्ड ${w}`, `Ward ${w}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <label className="lbl" htmlFor="nt-src">{L('किसकी ओर से', 'From')} <span className="subtle">{L('(वैकल्पिक)', '(optional)')}</span></label>
            <input id="nt-src" className="input" maxLength={80} value={source} onChange={(e) => setSource(e.target.value)} placeholder={L('जैसे: जलदाय विभाग, प्रधान', 'e.g. Water department, Pradhan')} />
          </div>

          <div className="divider" style={{ margin: '20px 0 6px' }} />
          <Opt icon={<CalendarClock />} tone="blue" on={hasEvent} onToggle={() => setHasEvent(!hasEvent)}
            title={L('तारीख और जगह', 'Date and place')} sub={L('बैठक, शिविर या काम का समय — ग्रामवासी याद दिलाने के लिए कैलेंडर में जोड़ सकेंगे', 'Meeting, camp or work time — villagers can add it to their calendar')} />
          {hasEvent && (
            <div className="stack" style={{ padding: '4px 0 12px' }}>
              <div className="row2">
                <div className="field" style={{ margin: 0 }}>
                  <label className="lbl small" htmlFor="nt-at">{L('कब', 'When')} <span className="req">*</span></label>
                  <input id="nt-at" className="input" type="datetime-local" value={evAt} aria-invalid={(bad.event && !evAt) || undefined} onChange={(e) => setEvAt(e.target.value)} />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="lbl small" htmlFor="nt-end">{L('कब तक (वैकल्पिक)', 'Until (optional)')}</label>
                  <input id="nt-end" className="input" type="datetime-local" value={evEnd} min={evAt || undefined} onChange={(e) => setEvEnd(e.target.value)} />
                </div>
              </div>
              <div className="row2">
                <div className="field" style={{ margin: 0 }}>
                  <label className="lbl small" htmlFor="nt-place">{L('जगह', 'Place')} <span className="req">*</span></label>
                  <input id="nt-place" className="input" maxLength={120} value={evPlace} aria-invalid={(bad.event && !evPlace.trim()) || undefined} onChange={(e) => setEvPlace(e.target.value)} placeholder={L('जैसे: पंचायत भवन परिसर', 'e.g. Panchayat Bhawan')} />
                </div>
                {category === 'gramsabha' && (
                  <div className="field" style={{ margin: 0 }}>
                    <label className="lbl small" htmlFor="nt-chair">{L('अध्यक्षता (वैकल्पिक)', 'Chaired by (optional)')}</label>
                    <input id="nt-chair" className="input" maxLength={80} value={evChair} onChange={(e) => setEvChair(e.target.value)} placeholder={L('जैसे: सरपंच', 'e.g. Sarpanch')} />
                  </div>
                )}
              </div>
            </div>
          )}
          <Opt icon={<BellRing />} on={notify} onToggle={() => setNotify(!notify)} disabled={wasPublished}
            title={L('पुश नोटिफिकेशन भेजें', 'Send a push notification')}
            sub={wasPublished ? (initial?.notify ? L('प्रकाशित करते समय भेजा जा चुका है', 'Already sent when it was published') : L('प्रकाशित करते समय नहीं भेजा गया', 'Not sent when it was published'))
              : L(`प्रकाशित करते ही ${wardText} के फ़ोन पर, जिन्होंने नोटिफिकेशन चालू किए हैं`, `On publishing, to phones in ${wardText} that turned notifications on`)} />
          <Opt icon={<Pin />} tone="red" on={pinned} onToggle={() => setPinned(!pinned)}
            title={L('सूचना पट्ट पर सबसे ऊपर रखें', 'Pin to the top of the notice board')} sub={L('जब तक आप हटा न दें', 'until you unpin it')} />
          <div className="opt-row" style={{ alignItems: 'flex-start' }}>
            <span className="ico sm gold"><CalendarClock /></span>
            <div style={{ flex: 1 }}>
              <label className="semi" htmlFor="nt-exp">{category === 'urgent' ? L('होम पेज बैनर कब तक दिखे', 'Show the home page banner until') : L('कब तक काम की है (वैकल्पिक)', 'Relevant until (optional)')}</label>
              <div className="subtle">{category === 'urgent' ? L('“ज़रूरी” सूचना होम पेज पर लाल बैनर में दिखती है। खाली छोड़ें तो हटाने तक दिखेगी।', 'An “urgent” notice shows in a red banner on the home page. Empty: until you change it.') : L('इसके बाद सूचना पुरानी मानी जाएगी', 'after this the notice counts as old')}</div>
              <input id="nt-exp" className="input" type="datetime-local" style={{ marginTop: 8, maxWidth: 280 }} value={expires} min={localInput(new Date())} onChange={(e) => setExpires(e.target.value)} />
            </div>
          </div>
        </fieldset>

        {err && <p className="err-text" role="alert" style={{ marginTop: 14 }}>{err}</p>}

        {editable && (
          <div className="grid d-g-2" style={{ gap: 12, marginTop: 18 }}>
            {wasPublished ? (
              <>
                <button type="button" className="btn btn-outline" disabled={busy || !!uploading} onClick={() => void save('draft')}><Undo2 />{L('प्रकाशन वापस लें', 'Unpublish')}</button>
                <button type="button" className="btn btn-primary" disabled={busy || !!uploading} onClick={() => void save('published')}><Save />{busy ? L('सेव हो रहा है…', 'Saving…') : L('बदलाव सेव करें', 'Save changes')}</button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-outline" disabled={busy || !!uploading} onClick={() => void save('draft')}><Save />{L('ड्राफ्ट सेव करें', 'Save draft')}</button>
                <button type="button" className="btn btn-primary" disabled={busy || !!uploading} onClick={() => void save('published')}><Send />{busy ? L('प्रकाशित हो रही है…', 'Publishing…') : L('प्रकाशित करें', 'Publish')}</button>
              </>
            )}
          </div>
        )}
        {initial && isPradhan(me) && !isBox && (
          <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10, color: 'var(--terracotta-600)' }} onClick={() => setDeleting(true)}><Trash2 />{L('सूचना हटाएं', 'Delete notice')}</button>
        )}
      </form>

      <aside className="stack" style={{ position: 'sticky', top: 96, alignSelf: 'start' }}>
        <div className="bold">{L('पूर्वावलोकन', 'Preview')}</div>
        {notify && !wasPublished && (
          <div className="phone-prev">
            <div className="notif">
              <div className="logo" style={{ width: 34, height: 34, fontSize: 18, borderRadius: 9, flex: 'none' }}>अ</div>
              <div style={{ minWidth: 0 }}>
                <div className="row-between xs"><span className="semi">{L('ई-पंचायत अचरोल', 'e-Panchayat Achrol')}</span><span className="muted">{L('अभी', 'now')}</span></div>
                <div className="semi small" style={{ lineHeight: 1.4 }}>{shownTitle}</div>
                <div className="xs muted" style={{ lineHeight: 1.4 }}>{plainBody.slice(0, 90)}{plainBody.length > 90 ? '…' : ''}</div>
              </div>
            </div>
          </div>
        )}
        {category === 'urgent' && (
          <div className="alert">
            <div className="ico">{noticeMeta.urgent.icon}</div>
            <div className="small"><b>{L('ज़रूरी सूचना', 'Urgent notice')}:</b> {shownTitle}<div className="xs" style={{ opacity: 0.8 }}>{L('होम पेज बैनर', 'Home page banner')}</div></div>
          </div>
        )}
        <div className="card flat" style={{ background: '#e7f6ec', borderColor: '#bfe6cb' }}>
          <div className="row xs semi" style={{ gap: 6, color: 'var(--wa)', marginBottom: 6 }}>{L('WhatsApp संदेश', 'WhatsApp message')}</div>
          <div className="small" style={{ lineHeight: 1.6, whiteSpace: 'pre-line' }}>{titleHi.trim() ? waText : shownTitle}</div>
          {wasPublished ? (
            <button type="button" className="btn btn-wa btn-block" style={{ marginTop: 12 }} onClick={() => whatsappShare(waText, link)}><Send />{L('WhatsApp ग्रुप में भेजें', 'Send to a WhatsApp group')}</button>
          ) : <div className="xs muted" style={{ marginTop: 8 }}>{L('प्रकाशित होने के बाद गांव के ग्रुप में भेज सकेंगे', 'You can send it to the village group after publishing')}</div>}
        </div>
        {wasPublished && initial && (
          <a className="row small semi" style={{ gap: 6, color: 'var(--green-700)' }} href={`/notices/${initial.id}`} target="_blank" rel="noreferrer">
            <ExternalLink style={{ width: 16 }} />{L('ग्रामवासियों को कैसी दिखती है', 'See it as villagers do')}
          </a>
        )}
      </aside>

      <ConfirmSheet open={deleting} onClose={() => setDeleting(false)} danger busy={busy}
        title={L('यह सूचना हटाएं?', 'Delete this notice?')}
        text={L('सूचना ग्रामवासियों के ऐप से हट जाएगी। यह वापस नहीं आएगी।', 'The notice disappears from the villagers’ app. This cannot be undone.')}
        confirmLabel={L('हटाएं', 'Delete')} onConfirm={() => void remove()} />
    </div>
  );
}

function Opt({ icon, tone = '', on, onToggle, title, sub, disabled }: {
  icon: ReactNode; tone?: string; on: boolean; onToggle: () => void; title: string; sub: string; disabled?: boolean;
}) {
  return (
    <button type="button" className="opt-row" role="switch" aria-checked={on} disabled={disabled} onClick={onToggle}
      style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.7 : 1 }}>
      <span className={`ico sm ${tone}`}>{icon}</span>
      <div style={{ flex: 1 }}><div className="semi">{title}</div><div className="subtle">{sub}</div></div>
      <span className={`toggle${on ? ' on' : ''}`} />
    </button>
  );
}

// Step 3: the complaint. Named: name, ward, optional location. Anonymous: nothing that identifies
// the villager is asked for or kept. Photos are shrunk on the phone before sending.
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  BadgeCheck, Camera, CircleAlert, EyeOff, Hash, Info, LocateFixed, MapPin, Mic, PhoneOff, Send,
  TimerOff, UserCheck, Wifi, X,
} from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useVillage } from '../lib/data';
import { usePageTitle } from '../lib/hooks';
import { deviceKey } from '../lib/share';
import { useDictation } from '../lib/speech';
import { blobToBase64, shrinkPhoto } from '../lib/image';
import { fileComplaint, reasonOf, type ComplaintCategory } from '../lib/callables';
import { getFlow, phoneSpaced, setFlow, setLastFiled, type Flow } from '../lib/complaintFlow';
import { CATEGORIES, EmergencyCard, StepPage, Stepper, useErrText } from '../components/complaint';
import type { BoxSettings } from '../types';

const MAX_PHOTOS = 3;

export default function ComplaintForm() {
  const { t } = useLang();
  usePageTitle(t('cf.title'));
  const flow = getFlow();
  if (!flow || flow.ticket === undefined) return <Navigate to="/complaint" replace />;
  return <StepPage crumb={t('cf.step3')}>{(box) => <FormStep flow={flow} box={box} />}</StepPage>;
}

interface Photo { blob: Blob; url: string }

function FormStep({ flow, box }: { flow: Flow; box: BoxSettings }) {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const errText = useErrText();
  const village = useVillage();
  const wardCount = village.data?.wardCount ?? 11;
  const anon = flow.anonymous;
  const verified = flow.ticket !== null;

  const [name, setName] = useState('');
  const [ward, setWard] = useState<number | ''>('');
  const [category, setCategory] = useState<ComplaintCategory | null>(null);
  const [landmark, setLandmark] = useState('');
  const [details, setDetails] = useState('');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locState, setLocState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [shrinking, setShrinking] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [expired, setExpired] = useState(() => !!flow.ticket && !!flow.ticketExp && Date.now() > flow.ticketExp);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const dictation = useDictation((text) => setDetails((d) => (d.trim() ? `${d.trim()} ${text}` : text)), lang);

  const missing = {
    name: !anon && name.trim().length < 2,
    ward: ward === '',
    category: !category,
    landmark: landmark.trim().length < 2,
    details: details.trim().length < 10,
    confirmed: !confirmed,
  };
  const invalid = Object.values(missing).some(Boolean);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photos.length;
    setShrinking(true);
    const added: Photo[] = [];
    for (const f of Array.from(files).slice(0, room)) {
      try {
        const blob = await shrinkPhoto(f);
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        added.push({ blob, url });
      } catch {
        setErr(t('cf.photoBad'));
      }
    }
    setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
    setShrinking(false);
  }
  function removePhoto(i: number) {
    setPhotos((p) => p.filter((_, k) => k !== i));
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocState('failed');
      return;
    }
    setLocState('busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // ~1 m is plenty to find a handpump; no need to keep more.
        setLocation({ lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5) });
        setLocState('idle');
      },
      () => setLocState('failed'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (invalid) {
      setErr(missing.details && !Object.entries(missing).some(([k, v]) => v && k !== 'details') ? t('cf.detailsShort') : t('cf.fillRequired'));
      return;
    }
    if (flow.ticket && flow.ticketExp && Date.now() > flow.ticketExp) {
      setExpired(true);
      return;
    }
    if (dictation.listening) dictation.toggle();
    setBusy(true);
    setErr('');
    try {
      const encoded = await Promise.all(photos.map((p) => blobToBase64(p.blob)));
      const { number } = await fileComplaint({
        ticket: flow.ticket ?? null,
        anonymous: anon,
        name: anon ? null : name.trim(),
        // Anonymous: sent only so the server can make the status-check key; it is not stored.
        phone: anon && !flow.ticket ? null : `+91${flow.phone}`,
        ward: ward as number,
        category: category!,
        description: details.trim(),
        landmark: landmark.trim(),
        location: anon ? null : location,
        photos: encoded,
        deviceKey: deviceKey(),
      });
      setLastFiled({
        number, category: category!, ward: ward as number, landmark: landmark.trim(), photos: photos.length, at: Date.now(),
        sessionId: box.sessionId, anonymous: anon, verified, name: anon ? null : name.trim(), phone: anon ? null : flow.phone,
      });
      setFlow(null);
      navigate(`/complaint/done/${number}`, { replace: true });
    } catch (e) {
      const reason = reasonOf(e);
      if (reason === 'already-filed') navigate('/complaint/filed', { replace: true });
      else if (reason === 'ticket-invalid') setExpired(true);
      else setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  if (expired) {
    return (
      <section className="card card-l" style={{ maxWidth: 560, textAlign: 'center' }}>
        <span className="ico lg gold" style={{ margin: '0 auto' }}><TimerOff /></span>
        <p className="semi" style={{ marginTop: 14 }}>{t('cf.ticketExpired')}</p>
        <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => { setFlow({ ...flow, ticket: undefined, sentAt: undefined }); navigate('/complaint', { replace: true }); }}>
          {t('cf.step1')}
        </button>
      </section>
    );
  }

  const bad = (k: keyof typeof missing) => tried && missing[k];

  return (
    <div className="split">
      <form className="card card-l" onSubmit={submit} noValidate>
        <Stepper step={3} />

        {anon ? (
          <>
            <div className="switch-row on" style={{ cursor: 'default' }}>
              <span className="ico sm" style={{ background: 'var(--green-700)', color: '#fff' }}><EyeOff /></span>
              <div style={{ flex: 1 }}>
                <div className="row wrap" style={{ gap: '4px 10px' }}><span className="semi">{t('cf.anonTitle')}</span><span className="verified"><BadgeCheck />{t('cf.verified')}</span></div>
                <div className="xs muted" style={{ lineHeight: 1.6 }}>{t('cf.anonInfo')}</div>
              </div>
            </div>
            <WardField ward={ward} setWard={setWard} wardCount={wardCount} bad={bad('ward')} style={{ marginTop: 18, maxWidth: 320 }} />
          </>
        ) : (
          <>
            <div className="bold" style={{ fontSize: 18, marginBottom: 14 }}>{t('cf.you')}</div>
            <div className="grid d-g-3" style={{ gap: 16 }}>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="cf-name">{t('cf.name')} <span className="req">*</span></label>
                <input id="cf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" aria-invalid={bad('name')} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <span className="lbl">{t('cf.mobile')}</span>
                {verified ? (
                  <>
                    <div className="input row-between" style={{ background: 'var(--green-50)', borderColor: 'var(--green-200)' }}><span>{phoneSpaced(flow.phone)}</span><span className="verified"><BadgeCheck />{t('cf.verified')}</span></div>
                    <div className="hint" style={{ color: 'var(--green-700)' }}>{t('cf.verifiedSub')}</div>
                  </>
                ) : (
                  <>
                    <div className="input row-between" style={{ background: 'var(--st-pending-bg)', borderColor: '#f1d29c' }}><span>{phoneSpaced(flow.phone)}</span><span className="badge st-pending" style={{ fontSize: 11, padding: '1px 6px' }}><PhoneOff />{t('cf.notVerified')}</span></div>
                    <div className="hint">{t('cf.notVerifiedSub')}</div>
                  </>
                )}
              </div>
              <WardField ward={ward} setWard={setWard} wardCount={wardCount} bad={bad('ward')} style={{ margin: 0 }} />
            </div>
          </>
        )}

        <div className="divider" style={{ margin: '22px 0' }} />
        <div className="bold" style={{ fontSize: 18, marginBottom: 14 }}>{t('cf.complaint')}</div>

        <div className="field">
          <span className="lbl" id="cf-cat">{t('cf.category')} <span className="req">*</span></span>
          <div className="cat-grid" role="radiogroup" aria-labelledby="cf-cat" aria-invalid={bad('category')}>
            {CATEGORIES.map((c) => (
              <button type="button" key={c.id} role="radio" aria-checked={category === c.id} className={`cat${category === c.id ? ' on' : ''}`} onClick={() => setCategory(c.id)}>
                <span className={`ico sm ${c.tone}`}>{c.icon}</span>{t(`cf.cat.${c.id}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <label className="lbl" htmlFor="cf-place">{t('cf.place')} <span className="req">*</span></label>
          <input id="cf-place" className="input" value={landmark} onChange={(e) => setLandmark(e.target.value)} maxLength={200} placeholder={t('cf.placePh')} aria-invalid={bad('landmark')} />
          {anon ? (
            <div className="hint">{t('cf.anonNoLocation')}</div>
          ) : location ? (
            <div className="hint row" style={{ gap: 8, color: 'var(--green-700)' }}>
              <MapPin style={{ width: 16, height: 16 }} />{t('cf.locationAdded')} · {location.lat}, {location.lng}
              <button type="button" className="link-btn" onClick={() => setLocation(null)}>{t('cf.removeLocation')}</button>
            </div>
          ) : (
            <>
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={locate} disabled={locState === 'busy'}>
                <LocateFixed />{t('cf.addLocation')}
              </button>
              {locState === 'failed' && <div className="hint" style={{ color: 'var(--terracotta-600)' }}>{t('cf.locationFailed')}</div>}
            </>
          )}
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <label className="lbl" htmlFor="cf-details">{t('cf.details')} <span className="req">*</span></label>
          {anon && (
            <div className="alert" style={{ padding: '10px 12px', marginBottom: 8, alignItems: 'center' }}>
              <Info style={{ width: 18, height: 18, flex: 'none' }} /><div className="xs">{t('cf.anonDetailsHint')}</div>
            </div>
          )}
          <div style={{ position: 'relative' }}>
            <textarea
              id="cf-details" className="input" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000}
              placeholder={t('cf.detailsPh')} style={{ minHeight: 130, lineHeight: 1.6, paddingBottom: dictation.supported ? 52 : undefined }} aria-invalid={bad('details')}
            />
            {dictation.supported && (
              <button type="button" className="btn btn-sm" onClick={dictation.toggle} aria-pressed={dictation.listening}
                style={{ position: 'absolute', right: 10, bottom: 12, background: dictation.listening ? 'var(--terracotta-600)' : 'var(--green-100)', color: dictation.listening ? '#fff' : 'var(--green-800)' }}>
                <Mic />{dictation.listening ? t('cf.listening') : t('cf.speak')}
              </button>
            )}
          </div>
          <div className="hint" style={{ textAlign: 'right' }}>{details.length} / 2000</div>
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <span className="lbl">{t('cf.photos')}</span>
          {photos.length < MAX_PHOTOS && (
            <label className="upload">
              <input type="file" accept="image/*" multiple onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} disabled={shrinking} />
              <span className="ico" style={{ background: '#fff' }}><Camera /></span>
              <div>
                <div className="semi">{shrinking ? t('cf.shrinking') : t('cf.photoBtn')}</div>
                <div className="xs" style={{ opacity: 0.8 }}>{anon ? t('cf.anonPhotoHint') : t('cf.photoHint')}</div>
              </div>
            </label>
          )}
          {photos.length > 0 && (
            <div className="thumbs">
              {photos.map((p, i) => (
                <div className="thumb" key={p.url}>
                  <img src={p.url} alt="" />
                  <button type="button" className="x" onClick={() => removePhoto(i)} aria-label={t('cf.removePhoto')}><X /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="row" style={{ marginTop: 20, alignItems: 'flex-start', background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }}
          role="checkbox" aria-checked={confirmed} onClick={() => setConfirmed(!confirmed)}>
          <span className={`cbox${confirmed ? ' on' : ''}`} style={bad('confirmed') ? { borderColor: 'var(--terracotta-600)' } : undefined} />
          <span className="small muted">{t('cf.confirm')}</span>
        </button>

        {err && <p className="err-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" style={{ marginTop: 20, minHeight: 54, fontSize: 17 }} disabled={busy || shrinking}>
          <Send />{busy ? t('cf.sendingC') : anon ? t('cf.sendAnon') : t('cf.send')}
        </button>
        <p className="xs muted" style={{ textAlign: 'center', marginTop: 8 }}><Wifi className="i-inline" /> {t('cf.keepOnline')}</p>
        <p className="xs muted" style={{ textAlign: 'center', marginTop: 14 }}>
          {t('cf.about181')} {t('cf.about181Text')} <a href="tel:181" className="semi" style={{ color: 'var(--green-700)' }}>181</a>
        </p>
      </form>

      <aside className="stack-l sticky" style={{ marginTop: 24 }}>
        <div className="card">
          {anon ? (
            <>
              <div className="bold" style={{ marginBottom: 14 }}>{t('cf.anonAfterTitle')}</div>
              <ul className="checklist">
                <li><EyeOff /><span>{t('cf.anonAfter1')}</span></li>
                <li><UserCheck /><span>{t('cf.anonAfter2')}</span></li>
                <li><PhoneOff /><span>{t('cf.anonAfter3')}</span></li>
                <li><Hash /><span>{t('cf.anonAfter4')}</span></li>
              </ul>
            </>
          ) : (
            <>
              <div className="bold" style={{ marginBottom: 14 }}>{t('cf.afterTitle')}</div>
              <ol className="numsteps">
                {([1, 2, 3] as const).map((n) => (
                  <li key={n}><div><div className="semi">{t(`cf.after${n}`)}</div><div className="subtle">{t(`cf.after${n}Sub`)}</div></div></li>
                ))}
              </ol>
            </>
          )}
          <div className="alert info" style={{ marginTop: 16 }}>
            <div className="ico" style={{ width: 32, height: 32 }}><CircleAlert /></div>
            <div className="xs">{t('cf.noTracking')}</div>
          </div>
        </div>
        <EmergencyCard />
      </aside>
    </div>
  );
}

function WardField({ ward, setWard, wardCount, bad, style }: {
  ward: number | ''; setWard: (w: number | '') => void; wardCount: number; bad: boolean; style?: CSSProperties;
}) {
  const { t } = useLang();
  return (
    <div className="field" style={style}>
      <label className="lbl" htmlFor="cf-ward">{t('cf.ward')} <span className="req">*</span></label>
      <select id="cf-ward" className="input" value={ward} onChange={(e) => setWard(e.target.value ? Number(e.target.value) : '')} aria-invalid={bad}>
        <option value="">{t('cf.wardPick')}</option>
        {Array.from({ length: wardCount }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('common.ward', { n })}</option>)}
      </select>
      <div className="hint">{t('cf.wardHint')}</div>
    </div>
  );
}

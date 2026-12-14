// Complaint box. Closed: when it opens next, and the rules. Open: step 1 of filing — mobile number
// and the "keep my name secret" choice; a code is then sent on WhatsApp (step 2, ComplaintCode).
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Trans } from 'react-i18next';
import {
  CalendarClock, ChevronRight, CircleCheck, Clock, EyeOff, Info, Landmark, Lock, LockOpen,
  MessageCircle, Phone, ShieldCheck, Siren, Smartphone, Users,
} from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBox, useContacts } from '../lib/data';
import { longDate } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { deviceKey } from '../lib/share';
import { requestOtp, reasonOf } from '../lib/callables';
import { cleanPhone, getFlow, getLastFiled, setFlow } from '../lib/complaintFlow';
import { EmergencyTiles, PageHead, Skeleton } from '../components/ui';
import { EmergencyCard, StatusLink, Stepper, useErrText } from '../components/complaint';
import { useBoxLine } from './Home';
import type { BoxSettings } from '../types';

export default function Complaint() {
  const { t } = useLang();
  const { data: box, loading } = useBox();
  usePageTitle(box?.isOpen ? t('cf.title') : t('box.title'));
  if (loading && !box) return <><PageHead title={t('box.title')} /><Skeleton h={260} count={1} /></>;
  return box?.isOpen ? <StepNumber box={box} /> : <Closed box={box} />;
}

function StepNumber({ box }: { box: BoxSettings }) {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const errText = useErrText();
  const boxLine = useBoxLine(box);
  const prev = getFlow();
  const [phone, setPhone] = useState(prev?.phone ?? '');
  const [anon, setAnon] = useState(prev?.anonymous ?? false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const last = getLastFiled();
  const filedNow = last && box.sessionId && last.sessionId === box.sessionId ? last : null;

  async function send(e: FormEvent) {
    e.preventDefault();
    const p = cleanPhone(phone);
    if (!p) {
      setErr(t('cf.phoneBad'));
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const r = await requestOtp({ phone: `+91${p}`, purpose: 'complaint', deviceKey: deviceKey(), lang });
      setFlow({ phone: p, anonymous: anon, sentAt: Date.now(), resendAfterSec: r.resendAfterSec, testMode: r.testMode });
      navigate('/complaint/code');
    } catch (e) {
      const reason = reasonOf(e);
      // A code went to this number moments ago: carry on with it instead of waiting.
      if (reason === 'resend-too-soon' && prev?.phone === p && prev.sentAt) {
        setFlow({ ...prev, anonymous: anon, ticket: undefined });
        navigate('/complaint/code');
      } else if (reason === 'already-filed') {
        navigate('/complaint/filed');
      } else {
        setErr(errText(e));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title={t('cf.title')} sub={t('cf.sub')} />

      <div className="card row" style={{ background: 'var(--green-50)', borderColor: 'var(--green-200)', marginBottom: 20, alignItems: 'flex-start' }}>
        <span className="ico" style={{ background: 'var(--green-600)', color: '#fff' }}><LockOpen /></span>
        <div style={{ flex: 1 }}>
          <div className="bold">{boxLine}</div>
          <ul className="small muted" style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
            {(['b1', 'b2', 'b3'] as const).map((k) => <li key={k}><Trans i18nKey={`cf.${k}`} components={{ b: <b /> }} /></li>)}
          </ul>
        </div>
      </div>

      <div className="split">
        <form className="card card-l" onSubmit={send} noValidate>
          <Stepper step={1} />

          {filedNow && (
            <div className="alert" style={{ marginBottom: 18 }}>
              <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
              <div className="xs">
                {t('cf.filedThisTime', { number: filedNow.number })}{' '}
                <Link to={`/complaint/done/${filedNow.number}`} className="semi" style={{ color: 'var(--green-700)' }}>{t('cf.seeReceipt')}</Link>
              </div>
            </div>
          )}

          <div className="field">
            <label className="lbl" htmlFor="cf-phone">{t('cf.phone')} <span className="req">*</span></label>
            <div className="input with-ic">
              <Smartphone /><span style={{ color: 'var(--ink-3)' }}>+91</span>
              <input
                id="cf-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14}
                value={phone} onChange={(e) => { setPhone(e.target.value); setErr(''); }}
                placeholder="90000 00000" aria-invalid={err === t('cf.phoneBad')} aria-describedby="cf-phone-hint"
              />
            </div>
            <div className="hint" id="cf-phone-hint">{t('cf.phoneHint')}</div>
          </div>

          <button type="button" className={`switch-row${anon ? ' on' : ''}`} style={{ marginTop: 18 }} role="switch" aria-checked={anon} onClick={() => setAnon(!anon)}>
            <span className="ico sm" style={anon ? { background: 'var(--green-700)', color: '#fff' } : { background: 'var(--line-2)', color: 'var(--ink-2)' }}><EyeOff /></span>
            <div style={{ flex: 1 }}>
              <div className="semi">{t('cf.anon')}</div>
              <div className="xs muted" style={{ lineHeight: 1.6 }}>{t('cf.anonText')}</div>
            </div>
            <span className={`toggle${anon ? ' on' : ''}`} />
          </button>

          {err && <p className="err-text" role="alert">{err}</p>}
          <button className="btn btn-wa btn-block" style={{ marginTop: 20, minHeight: 54, fontSize: 17 }} disabled={busy}>
            <MessageCircle />{busy ? t('cf.sending') : t('cf.sendCode')}
          </button>

          <div className="row xs muted" style={{ marginTop: 14, alignItems: 'flex-start', gap: 8, lineHeight: 1.6 }}>
            <ShieldCheck style={{ width: 16, height: 16, flex: 'none', marginTop: 2, color: 'var(--green-700)' }} />
            <span>{t('cf.privacy')}</span>
          </div>

          <div className="divider" style={{ margin: '22px 0' }} />
          <div className="escalate">
            <span className="ico sm gold"><Landmark /></span>
            <div style={{ flex: 1 }} className="small">{t('cf.about181')}<br /><span className="muted">{t('cf.about181Text')}</span></div>
            <a className="btn btn-outline btn-sm" href="tel:181"><Phone />181</a>
          </div>
        </form>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <div className="card">
            <div className="bold" style={{ marginBottom: 14 }}>{t('cf.howTitle')}</div>
            <ol className="numsteps">
              {([1, 2, 3] as const).map((n) => (
                <li key={n}><div><div className="semi">{t(`cf.how${n}`)}</div><div className="subtle">{t(`cf.how${n}Sub`)}</div></div></li>
              ))}
            </ol>
            <div className="alert info" style={{ marginTop: 16 }}>
              <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
              <div className="xs">{t('cf.noTracking')}</div>
            </div>
          </div>
          <StatusLink />
          <EmergencyCard />
        </aside>
      </div>
    </>
  );
}

function Closed({ box }: { box: BoxSettings | null }) {
  const { t, tr, lang } = useLang();
  const contacts = useContacts();
  const rules = ['who', 'one', 'verify', 'anonymous', 'internet', 'number'] as const;
  return (
    <>
      <PageHead title={t('box.title')} sub={t('box.sub')} />
      <div className="split">
        <div className="stack-l">
          <section className="card closed-hero">
            <div className="lockbox"><Lock /></div>
            <span className="badge" style={{ marginTop: 18, background: 'var(--line-2)', color: 'var(--ink-2)' }}><Lock />{t('box.closedBadge')}</span>
            <h2 style={{ fontSize: 24, marginTop: 10 }}>{t('box.closedTitle')}</h2>
            <p className="muted" style={{ marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>
              {t('box.closedText')}{box?.lastClosedAt ? ` ${t('box.lastOpened', { date: longDate(box.lastClosedAt, lang) })}` : ''}
            </p>
            {box?.nextOpening && (
              <div className="card flat row" style={{ maxWidth: 420, margin: '18px auto 0', textAlign: 'left', background: 'var(--marigold-100)', borderColor: '#f2d9ab' }}>
                <span className="ico gold" style={{ background: '#fff' }}><CalendarClock /></span>
                <div><div className="xs muted">{t('box.announcement')}</div><div className="semi">{tr(box.nextOpening)}</div></div>
              </div>
            )}
          </section>

          <section className="card">
            <div className="bold" style={{ marginBottom: 12 }}>{t('box.rulesTitle')}</div>
            <ul className="checklist">
              {rules.map((r) => <li key={r}><CircleCheck /><span>{t(`box.rule.${r}`)}</span></li>)}
            </ul>
          </section>

          <a className="card card-link" href="tel:181" style={{ borderColor: 'var(--line)' }}>
            <span className="ico blue"><Phone /></span>
            <div><div className="bold">{t('box.sampark')}</div><div className="subtle">{t('box.samparkText')}</div></div>
            <span className="btn btn-outline btn-sm" style={{ marginLeft: 'auto' }}>181</span>
          </a>
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <StatusLink />
          <div className="card" style={{ borderColor: '#f3cbbd' }}>
            <div className="row" style={{ marginBottom: 8 }}><span className="ico sm red"><Siren /></span><div className="bold">{t('box.emergencyTitle')}</div></div>
            <p className="subtle" style={{ marginBottom: 12 }}>{t('box.emergencyText')}</p>
            <EmergencyTiles contacts={contacts.data} />
          </div>
          <Link className="card card-link" to="/team"><span className="ico"><Users /></span><div><div className="bold">{t('box.talkWard')}</div><div className="subtle">{t('box.teamNumbers')}</div></div><ChevronRight style={{ marginLeft: 'auto' }} /></Link>
          <Link className="card card-link" to="/services"><span className="ico gold"><Clock /></span><div><div className="bold">{t('box.office')}</div><div className="subtle">{t('box.officeHours')}</div></div><ChevronRight style={{ marginLeft: 'auto' }} /></Link>
        </aside>
      </div>
    </>
  );
}

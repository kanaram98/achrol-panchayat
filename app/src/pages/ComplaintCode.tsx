// Step 2: the 6-digit code sent on WhatsApp. After a minute without success, more options appear:
// resend, change the number, or (named complaints only) file without a code as "not verified".
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  Building2, ChevronRight, CircleAlert, CircleHelp, EyeOff, FlaskConical, Hand, MessageCircle,
  Phone, PhoneOff, RotateCw, ShieldCheck, Smartphone, Timer,
} from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useVillage } from '../lib/data';
import { usePageTitle, useToast } from '../lib/hooks';
import { deviceKey } from '../lib/share';
import { phoneDisplay, telHref } from '../lib/format';
import { reasonOf, requestOtp, verifyOtp } from '../lib/callables';
import { getFlow, phoneSpaced, setFlow, type Flow } from '../lib/complaintFlow';
import { StepPage, Stepper, useErrText } from '../components/complaint';

const HELP_AFTER_MS = 60_000;

export default function ComplaintCode() {
  const { t } = useLang();
  usePageTitle(t('cf.title'));
  const flow = getFlow();
  if (!flow?.sentAt) return <Navigate to="/complaint" replace />;
  return <StepPage crumb={t('cf.step2')}>{() => <CodeStep initial={flow} />}</StepPage>;
}

/** Re-renders every second while mounted. */
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function CodeStep({ initial }: { initial: Flow }) {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const toast = useToast();
  const errText = useErrText();
  const village = useVillage();
  const now = useNow();
  const [flow, setLocal] = useState(initial);
  const [digits, setDigits] = useState<string[]>(() => Array(6).fill(''));
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [err, setErr] = useState('');
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const sentAt = flow.sentAt ?? 0;
  const resendIn = Math.max(0, Math.ceil((sentAt + (flow.resendAfterSec ?? 30) * 1000 - now) / 1000));
  const showHelp = now - sentAt >= HELP_AFTER_MS;
  const officePhone = village.data?.office.phone ?? null;

  useEffect(() => boxes.current[0]?.focus(), []);

  function save(f: Flow) {
    setFlow(f);
    setLocal(f);
  }

  /** Puts typed or pasted digits into the boxes from position i onwards. */
  function fill(i: number, raw: string) {
    const typed = raw.replace(/\D/g, '');
    const next = [...digits];
    if (!typed) next[i] = '';
    for (let k = 0; k < typed.length && i + k < 6; k++) next[i + k] = typed[k];
    setDigits(next);
    setErr('');
    const at = Math.min(i + typed.length, 5);
    if (typed) boxes.current[at]?.focus();
    const code = next.join('');
    if (code.length === 6 && typed && !busy) void verify(code);
  }
  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      const next = [...digits];
      next[i - 1] = '';
      setDigits(next);
      boxes.current[i - 1]?.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < 5) boxes.current[i + 1]?.focus();
  }
  function onPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    fill(i, e.clipboardData.getData('text'));
  }

  async function verify(code = digits.join('')) {
    if (code.length !== 6) {
      setErr(t('err.otp-invalid'));
      return;
    }
    setBusy('verify');
    setErr('');
    try {
      const r = await verifyOtp({ phone: `+91${flow.phone}`, code, purpose: 'complaint' });
      save({ ...flow, ticket: r.ticket ?? null, ticketExp: Date.now() + (r.expiresInMin ?? 30) * 60_000 });
      navigate('/complaint/form', { replace: true });
    } catch (e) {
      const reason = reasonOf(e);
      if (reason === 'already-filed') {
        navigate('/complaint/filed', { replace: true });
        return;
      }
      setErr(errText(e));
      setDigits(Array(6).fill(''));
      boxes.current[0]?.focus();
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    setBusy('resend');
    setErr('');
    try {
      const r = await requestOtp({ phone: `+91${flow.phone}`, purpose: 'complaint', deviceKey: deviceKey(), lang });
      save({ ...flow, sentAt: Date.now(), resendAfterSec: r.resendAfterSec, testMode: r.testMode });
      setDigits(Array(6).fill(''));
      boxes.current[0]?.focus();
      toast(t('cf.resent'));
    } catch (e) {
      if (reasonOf(e) === 'already-filed') navigate('/complaint/filed', { replace: true });
      else setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  function withoutCode() {
    save({ ...flow, ticket: null, ticketExp: undefined });
    navigate('/complaint/form', { replace: true });
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void verify();
  };
  const bad = !!err && !busy;

  return (
    <div className="split">
      <form className="card card-l" onSubmit={submit} noValidate>
        <Stepper step={2} />

        <span className="ico lg" style={{ background: '#dcf5e5', color: 'var(--wa)' }}><MessageCircle /></span>
        <h2 style={{ fontSize: 22, marginTop: 14 }}>{t('cf.codeTitle')}</h2>
        <p className="subtle" style={{ marginTop: 4 }}>
          {t('cf.codeSent', { phone: `+91 ${phoneSpaced(flow.phone)}` })}{' '}
          <button type="button" className="link-btn semi" style={{ color: 'var(--green-700)' }} onClick={() => navigate('/complaint')}>{t('cf.changeNumber')}</button>
        </p>

        {flow.testMode && (
          <div className="alert info" style={{ marginTop: 14 }}>
            <div className="ico" style={{ width: 32, height: 32 }}><FlaskConical /></div>
            <div className="xs">{t('cf.testMode')}</div>
          </div>
        )}

        <div className="field" style={{ marginTop: 20 }}>
          <span className="lbl" id="cf-code-lbl">{t('cf.codeLabel')}</span>
          <div className={`otp${bad ? ' err' : ''}`} role="group" aria-labelledby="cf-code-lbl">
            {digits.map((d, i) => (
              <input
                key={i} ref={(el) => { boxes.current[i] = el; }}
                value={d} inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? 'one-time-code' : 'off'}
                aria-label={`${t('cf.codeLabel')} ${i + 1}`} aria-invalid={bad}
                onChange={(e) => fill(i, e.target.value.slice(d && e.target.value.length > 1 ? 1 : 0))}
                onKeyDown={(e) => onKey(i, e)} onPaste={(e) => onPaste(i, e)} onFocus={(e) => e.target.select()}
                disabled={busy === 'verify'}
              />
            ))}
          </div>
          <div className="row-between hint" style={{ marginTop: 8 }}>
            <span><Timer className="i-inline" /> {t('cf.codeValid')}</span>
            {resendIn > 0
              ? <span>{t('cf.resendIn', { s: `0:${String(resendIn).padStart(2, '0')}` })}</span>
              : <button type="button" className="link-btn semi" style={{ color: 'var(--green-700)' }} onClick={resend} disabled={!!busy}>{t('cf.resend')}</button>}
          </div>
        </div>

        {err && <p className="err-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" style={{ marginTop: 20, minHeight: 54, fontSize: 17 }} disabled={!!busy}>
          <ShieldCheck />{busy === 'verify' ? t('cf.verifying') : t('cf.verify')}
        </button>

        {!showHelp && <p className="xs muted" style={{ textAlign: 'center', marginTop: 10 }}>{t('cf.noCodeYet')}</p>}

        {showHelp && (
          <>
            <div className="bold" style={{ margin: '22px 0 10px' }}>{t('cf.noCode')}</div>
            <button type="button" className="opt" onClick={resend} disabled={!!busy || resendIn > 0}>
              <span className="ico sm" style={{ background: '#dcf5e5', color: 'var(--wa)' }}><RotateCw /></span>
              <div><div className="semi">{resendIn > 0 ? t('cf.resendIn', { s: `0:${String(resendIn).padStart(2, '0')}` }) : t('cf.resend')}</div><div className="xs muted">{t('cf.resendSub')}</div></div>
              <ChevronRight className="go" />
            </button>
            <button type="button" className="opt" onClick={() => navigate('/complaint')}>
              <span className="ico sm"><Smartphone /></span>
              <div><div className="semi">{t('cf.changeNumber')}</div><div className="xs muted">{t('cf.changeSub')}</div></div>
              <ChevronRight className="go" />
            </button>
            {flow.anonymous ? (
              <p className="xs muted" style={{ marginTop: 10, lineHeight: 1.6 }}><EyeOff className="i-inline" /> {t('cf.noWaAnon')}</p>
            ) : (
              <button type="button" className="opt" style={{ borderStyle: 'dashed' }} onClick={withoutCode}>
                <span className="ico sm gold"><PhoneOff /></span>
                <div>
                  <div className="semi">{t('cf.noWa')}</div>
                  <div className="xs muted" style={{ lineHeight: 1.6 }}>
                    <span className="badge st-pending" style={{ fontSize: 11, padding: '1px 6px' }}><CircleAlert />{t('cf.notVerified')}</span> {t('cf.noWaSub')}
                  </div>
                </div>
                <ChevronRight className="go" />
              </button>
            )}
          </>
        )}

        <div className="alert" style={{ marginTop: 18 }}>
          <div className="ico" style={{ width: 32, height: 32 }}><Hand /></div>
          <div className="xs">{t('cf.dontShare')}</div>
        </div>
      </form>

      <aside className="stack-l sticky" style={{ marginTop: 24 }}>
        {showHelp ? (
          <>
            <div className="card">
              <div className="bold" style={{ marginBottom: 10 }}>{t('cf.whyTitle')}</div>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
                <li>{t('cf.why1')}</li><li>{t('cf.why2')}</li><li>{t('cf.why3')}</li>
              </ul>
            </div>
            <div className="card">
              <div className="row" style={{ marginBottom: 8 }}><span className="ico sm"><Building2 /></span><div className="bold">{t('cf.askOffice')}</div></div>
              <p className="subtle">{t('cf.askOfficeSub')}</p>
              {officePhone && <a className="btn btn-outline btn-sm" style={{ marginTop: 10 }} href={telHref(officePhone)}><Phone />{phoneDisplay(officePhone)}</a>}
            </div>
          </>
        ) : (
          <>
            <div className="card">
              <div className="bold" style={{ marginBottom: 12 }}>{t('cf.waPreview')}</div>
              <div className="wa-chat">
                <div className="wa-head"><div className="logo">अ</div><div><div className="semi">ई-पंचायत अचरोल</div><div className="xs muted">{t('cf.waBusiness')}</div></div></div>
                <div className="wa-bubble">{t('cf.waText', { code: '••••••' })}</div>
              </div>
              <p className="xs muted" style={{ marginTop: 10, lineHeight: 1.6 }}>{t('cf.waTip')}</p>
            </div>
            <div className="card">
              <div className="row" style={{ marginBottom: 8 }}><span className="ico sm"><CircleHelp /></span><div className="bold">{t('cf.help')}</div></div>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
                <li>{t('cf.help1')}</li><li>{t('cf.help2')}</li><li>{t('cf.help3')}</li>
              </ul>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

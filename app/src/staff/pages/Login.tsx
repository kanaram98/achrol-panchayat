// Staff login: mobile number, then the code sent on WhatsApp. Only numbers the Pradhan
// added as members get a code (design/prototype/admin-login.html).
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { signInWithCustomToken } from 'firebase/auth';
import { ArrowLeft, FlaskConical, Inbox, Info, LogIn, Megaphone, MessageCircle, ShieldCheck, Smartphone, UserCog } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { deviceKey } from '../../lib/share';
import { requestOtp, verifyOtp } from '../../lib/callables';
import { cleanPhone, phoneSpaced } from '../../lib/complaintFlow';
import { OtpBoxes } from '../../components/OtpBoxes';
import { useErrText } from '../../components/complaint';
import { auth } from '../fb';
import { homeOf, logout, useStaffState } from '../auth';
import { useL } from '../l';

export default function Login() {
  const L = useL();
  const { lang } = useLang();
  usePageTitle(L('स्टाफ लॉगिन', 'Staff login'));
  const state = useStaffState();
  const [params] = useSearchParams();
  const errText = useErrText();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const [sentAt, setSentAt] = useState(0);
  const [wait, setWait] = useState(30);
  const [testMode, setTestMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (step !== 'code') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  if (state.status === 'in') {
    const next = params.get('next');
    return <Navigate to={next?.startsWith('/staff/') ? next : homeOf(state.me)} replace />;
  }

  const resendIn = Math.max(0, Math.ceil((sentAt + wait * 1000 - now) / 1000));

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const p = cleanPhone(phone);
    if (!p) {
      setErr(L('सही 10 अंकों का मोबाइल नंबर लिखें', 'Enter a valid 10-digit mobile number'));
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const r = await requestOtp({ phone: `+91${p}`, purpose: 'staff', deviceKey: deviceKey(), lang });
      setPhone(p);
      setSentAt(Date.now());
      setNow(Date.now());
      setWait(r.resendAfterSec);
      setTestMode(r.testMode);
      setCode('');
      setResetKey((k) => k + 1);
      setStep('code');
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify(entered = code) {
    if (entered.length !== 6) {
      setErr(L('6 अंकों का कोड डालें', 'Enter the 6-digit code'));
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const r = await verifyOtp({ phone: `+91${phone}`, code: entered, purpose: 'staff' });
      await signInWithCustomToken(auth, r.customToken!);
      // StaffProvider sees the new user and this page redirects.
    } catch (e) {
      setErr(errText(e));
      setCode('');
      setResetKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const features = [
    { icon: <Megaphone />, title: L('एक क्लिक में सूचना', 'Notices in one tap'), sub: L('सभी ग्रामवासियों के फ़ोन पर तुरंत नोटिफिकेशन', 'Instant notification on every villager’s phone') },
    { icon: <Inbox />, title: L('शिकायत प्रबंधन', 'Complaint handling'), sub: L('वार्ड और प्रकार के अनुसार, फोटो सहित', 'By ward and type, with photos') },
    { icon: <UserCog />, title: L('भूमिका अनुसार अनुमति', 'Role-based access'), sub: L('प्रधान तय करते हैं कि कौन क्या देख और बदल सकता है', 'The Pradhan decides who can see and change what') },
  ];

  return (
    <main className="login">
      <section className="panel">
        <span className="ring" style={{ width: 420, height: 420, right: -160, top: -140 }} />
        <span className="ring" style={{ width: 260, height: 260, right: -60, top: -40 }} />
        <Link className="brand" to="/">
          <div className="logo">अ</div>
          <div><div className="brand-name" style={{ color: '#fff' }}>{L('ई-पंचायत अचरोल', 'e-Panchayat Achrol')}</div><div className="brand-sub" style={{ color: '#a9c9b8' }}>{L('स्टाफ पैनल', 'Staff panel')}</div></div>
        </Link>
        <h1 style={{ fontSize: 26, marginTop: 28, maxWidth: 440 }}>{L('पंचायत का काम, अब मोबाइल से', 'Panchayat work, now from your phone')}</h1>
        <p style={{ color: '#cfe3d7', marginTop: 6, maxWidth: 440 }}>{L('सूचना भेजें, शिकायतें संभालें और गांव को हर काम की जानकारी दें।', 'Send notices, handle complaints and keep the village informed.')}</p>
        <div className="feat">
          {features.map((f) => (
            <div key={f.title} className="row" style={{ alignItems: 'flex-start' }}>
              <span className="ico" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}>{f.icon}</span>
              <div><div className="bold">{f.title}</div><div className="small" style={{ color: '#b9d3c4' }}>{f.sub}</div></div>
            </div>
          ))}
        </div>
      </section>

      <div className="formside">
        <form className="card card-l" style={{ boxShadow: 'var(--shadow-l)' }} onSubmit={step === 'phone' ? send : (e) => { e.preventDefault(); void verify(); }} noValidate>
          <span className="ico lg"><ShieldCheck /></span>
          <h2 style={{ fontSize: 24, marginTop: 14 }}>{L('स्टाफ लॉगिन', 'Staff login')}</h2>
          <p className="subtle">{L('मोबाइल नंबर और WhatsApp कोड से लॉगिन करें', 'Log in with your mobile number and a WhatsApp code')}</p>

          {state.status === 'denied' && (
            <div className="alert" style={{ marginTop: 14 }}>
              <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
              <div className="xs">
                {state.reason === 'member-inactive' ? L('आपका खाता निष्क्रिय है।', 'Your account is inactive.') : L('यह खाता पंचायत टीम में नहीं है।', 'This account is not in the panchayat team.')}{' '}
                <button type="button" className="link-btn" onClick={() => void logout()}>{L('लॉग आउट', 'Log out')}</button>
              </div>
            </div>
          )}

          {step === 'phone' ? (
            <div className="field" style={{ marginTop: 18 }}>
              <label className="lbl" htmlFor="st-phone">{L('मोबाइल नंबर', 'Mobile number')}</label>
              <div className="input with-ic">
                <Smartphone /><span style={{ color: 'var(--ink-3)' }}>+91</span>
                <input id="st-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErr(''); }} placeholder="90000 00000" autoFocus />
              </div>
            </div>
          ) : (
            <>
              <div className="field" style={{ marginTop: 18 }}>
                <span className="lbl">{L('मोबाइल नंबर', 'Mobile number')}</span>
                <div className="input with-ic">
                  <Smartphone /><span style={{ color: 'var(--ink)', fontWeight: 600 }}>+91 {phoneSpaced(phone)}</span>
                  <button type="button" className="link-btn small semi" style={{ marginLeft: 'auto', color: 'var(--green-700)' }} onClick={() => { setStep('phone'); setErr(''); }}>{L('बदलें', 'Change')}</button>
                </div>
              </div>
              <div className="field">
                <span className="lbl">{L('WhatsApp पर आया कोड डालें', 'Enter the code from WhatsApp')}</span>
                <OtpBoxes label={L('कोड', 'Code')} bad={!!err && !busy} disabled={busy} resetKey={resetKey}
                  onChange={(c) => { setCode(c); setErr(''); }} onComplete={(c) => { if (!busy) void verify(c); }} />
                <div className="row-between hint" style={{ marginTop: 8, gap: 10 }}>
                  <span>{L('WhatsApp से कोड भेजा गया', 'Code sent on WhatsApp')}</span>
                  {resendIn > 0
                    ? <span>{L(`0:${String(resendIn).padStart(2, '0')} में दोबारा भेजें`, `Resend in 0:${String(resendIn).padStart(2, '0')}`)}</span>
                    : <button type="button" className="link-btn semi" style={{ color: 'var(--green-700)' }} onClick={() => void send()} disabled={busy}>{L('कोड दोबारा भेजें', 'Resend code')}</button>}
                </div>
              </div>
              {testMode && (
                <div className="alert info" style={{ marginTop: 6 }}>
                  <div className="ico" style={{ width: 32, height: 32 }}><FlaskConical /></div>
                  <div className="xs">{L('टेस्ट मोड: कोड WhatsApp पर नहीं भेजा गया। टेस्ट कोड डेवलपर से लें।', 'Test mode: the code was not sent on WhatsApp. Get the test code from the developer.')}</div>
                </div>
              )}
            </>
          )}

          {err && <p className="err-text" role="alert">{err}</p>}
          <button className={`btn btn-block ${step === 'phone' ? 'btn-wa' : 'btn-primary'}`} style={{ marginTop: 20 }} disabled={busy}>
            {step === 'phone'
              ? <><MessageCircle />{busy ? L('भेजा जा रहा है…', 'Sending…') : L('WhatsApp पर कोड भेजें', 'Send code on WhatsApp')}</>
              : <><LogIn />{busy ? L('जांच हो रही है…', 'Checking…') : L('सत्यापित करें और लॉगिन करें', 'Verify and log in')}</>}
          </button>

          <div className="alert info" style={{ marginTop: 18 }}>
            <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
            <div className="xs">{L('केवल वही नंबर लॉगिन कर सकते हैं जिन्हें प्रधान ने सदस्य के रूप में जोड़ा है। आपको क्या दिखेगा, यह प्रधान द्वारा दी गई अनुमति पर निर्भर है।', 'Only numbers the Pradhan has added as members can log in. What you see depends on the permissions the Pradhan gave you.')}</div>
          </div>
          <Link to="/" className="row small semi" style={{ justifyContent: 'center', marginTop: 16, color: 'var(--ink-2)', gap: 6 }}><ArrowLeft />{L('ऐप पर वापस जाएं', 'Back to the app')}</Link>
        </form>
      </div>
    </main>
  );
}

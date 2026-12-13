import { ArrowLeft, Inbox, Info, Megaphone, ShieldCheck, UserCog } from 'lucide-react';
import { Link } from 'react-router';
import { useLang } from '../lib/i18n';
import { usePageTitle } from '../lib/hooks';

/** Placeholder until milestone 4 (staff OTP login and the admin panel). */
export default function StaffLogin() {
  const { t } = useLang();
  usePageTitle(t('staff.login'));
  const features = [
    { icon: <Megaphone />, title: t('staff.f1'), sub: t('staff.f1Sub') },
    { icon: <Inbox />, title: t('staff.f2'), sub: t('staff.f2Sub') },
    { icon: <UserCog />, title: t('staff.f3'), sub: t('staff.f3Sub') },
  ];
  return (
    <div style={{ maxWidth: 520, margin: '24px auto' }}>
      <div className="card card-l">
        <span className="ico lg"><ShieldCheck /></span>
        <h1 style={{ fontSize: 24, marginTop: 14 }}>{t('staff.login')}</h1>
        <p className="subtle">{t('staff.soon')}</p>
        <div className="stack" style={{ marginTop: 18 }}>
          {features.map((f) => (
            <div key={f.title} className="row" style={{ alignItems: 'flex-start' }}>
              <span className="ico sm">{f.icon}</span>
              <div><div className="semi">{f.title}</div><div className="subtle">{f.sub}</div></div>
            </div>
          ))}
        </div>
        <div className="alert info" style={{ marginTop: 18 }}>
          <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
          <div className="xs">{t('staff.onlyPradhan')}</div>
        </div>
        <Link to="/" className="row small semi" style={{ justifyContent: 'center', marginTop: 16, color: 'var(--ink-2)', gap: 6 }}>
          <ArrowLeft />{t('staff.back')}
        </Link>
      </div>
    </div>
  );
}

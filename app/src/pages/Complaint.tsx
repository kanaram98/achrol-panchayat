// Complaint box page. Milestone 2: shows whether the box is open, its rules and help.
// The filing form (WhatsApp OTP, named/anonymous) is added in milestone 3.
import { Link } from 'react-router';
import { CalendarClock, ChevronRight, CircleCheck, Clock, Lock, LockOpen, Phone, Siren, Users, Wrench } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBox, useContacts } from '../lib/data';
import { longDate } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { EmergencyTiles, PageHead, Skeleton } from '../components/ui';
import { useBoxLine } from './Home';

export default function Complaint() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('box.title'));
  const { data: box, loading } = useBox();
  const contacts = useContacts();
  const boxLine = useBoxLine(box);
  const rules = ['who', 'one', 'verify', 'anonymous', 'internet', 'number'] as const;

  return (
    <>
      <PageHead title={t('box.title')} sub={t('box.sub')} />
      <div className="split">
        <div className="stack-l">
          {loading && !box ? <Skeleton h={260} count={1} /> : box?.isOpen ? (
            <section className="card closed-hero" style={{ background: 'linear-gradient(160deg,#fff,var(--green-50))', borderColor: 'var(--green-200)' }}>
              <div className="lockbox open"><LockOpen /></div>
              <span className="badge st-done" style={{ marginTop: 18 }}><LockOpen />{t('box.openBadge')}</span>
              <h2 style={{ fontSize: 24, marginTop: 10 }}>{t('box.openTitle')}</h2>
              <p className="muted" style={{ marginTop: 6, maxWidth: 460, marginInline: 'auto' }}>{boxLine}</p>
              {box.message && <p className="semi" style={{ marginTop: 6 }}>{tr(box.message)}</p>}
              <div className="card flat row" style={{ maxWidth: 460, margin: '18px auto 0', textAlign: 'left', background: 'var(--marigold-100)', borderColor: '#f2d9ab' }}>
                <span className="ico gold" style={{ background: '#fff' }}><Wrench /></span>
                <div><div className="semi">{t('box.formSoonTitle')}</div><div className="xs muted">{t('box.formSoonText')}</div></div>
              </div>
            </section>
          ) : (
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
          )}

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

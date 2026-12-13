import { Phone, PhoneCall } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useContacts } from '../lib/data';
import { phoneDisplay, telHref } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { LoadError, PageHead, SectionTitle, Skeleton } from '../components/ui';
import { Icon } from '../components/Icon';

export default function Contacts() {
  const { t, tr } = useLang();
  usePageTitle(t('contacts.title'));
  const { data, loading, error } = useContacts();
  const sos = data.find((c) => c.sos);
  const helplines = data.filter((c) => c.scope === 'helpline' && !c.sos);
  const local = data.filter((c) => c.scope === 'local');

  return (
    <>
      <PageHead title={t('contacts.title')} sub={t('contacts.sub')} />
      {error && <LoadError />}
      {loading && !data.length ? <Skeleton count={4} /> : (
        <>
          {sos && (
            <a className="sos" href={telHref(sos.phone)} style={{ marginBottom: 24 }}>
              <span className="ico lg" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Icon name={sos.icon} /></span>
              <div style={{ flex: 1 }}><div className="big">{sos.display ?? sos.phone}</div><div className="semi">{tr(sos.note)}</div></div>
              <span className="call-btn" style={{ background: '#fff', color: 'var(--terracotta-600)', width: 56, height: 56 }}><PhoneCall /></span>
            </a>
          )}

          <section style={{ marginBottom: 28 }}>
            <SectionTitle title={t('contacts.helplines')} />
            <div className="grid d-g-3">
              {helplines.map((c) => {
                const label = c.display ?? c.phone;
                return (
                  <a key={c.id} className="card hl" href={telHref(c.phone)} aria-label={`${tr(c.name)} ${label}`}>
                    <span className={`no${label.length > 6 ? ' sm' : ''}`}>{label}</span>
                    <div style={{ flex: 1 }}><div className="semi">{tr(c.name)}</div><div className="subtle">{tr(c.note)}</div></div>
                    <span className={`call-btn${c.urgent ? ' red' : ''}`}><Phone /></span>
                  </a>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle title={t('contacts.local')} />
            <div className="list grid d-g-2" style={{ gap: 0 }}>
              {local.map((c) => (
                <div key={c.id} className="li">
                  <span className="ico sm"><Icon name={c.icon} /></span>
                  <div style={{ flex: 1 }}>
                    <div className="title">{tr(c.name)}</div>
                    <div className="meta"><span>{phoneDisplay(c.phone)}</span>{c.note && <span>{tr(c.note)}</span>}</div>
                  </div>
                  <a className="call-btn" href={telHref(c.phone)} aria-label={`${t('common.call')} ${tr(c.name)}`}><Phone /></a>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}

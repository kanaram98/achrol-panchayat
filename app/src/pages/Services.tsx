import { CircleCheck, Clock, ExternalLink, FileText, Navigation, Phone, Timer } from 'lucide-react';
import { Link } from 'react-router';
import { useLang } from '../lib/i18n';
import { useLinks, useServices, useVillage } from '../lib/data';
import { officeOpenNow, telHref } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { DummyNote, LoadError, PageHead, SectionTitle, Skeleton } from '../components/ui';
import { Icon } from '../components/Icon';

const tones = ['', '', 'gold', '', 'blue'];

export default function Services() {
  const { t, tr } = useLang();
  usePageTitle(t('services.title'));
  const services = useServices();
  const links = useLinks();
  const village = useVillage().data;
  const office = village?.office;
  const open = office ? officeOpenNow(office) : false;

  return (
    <>
      <PageHead title={t('services.title')} sub={t('services.sub')} crumbs={t('services.crumb')} />
      {(services.error || links.error) && <LoadError />}

      <div className="split">
        <div className="stack-l">
          <section>
            <SectionTitle title={t('services.certificates')} />
            {services.loading && !services.data.length ? <Skeleton /> : (
              <div className="list">
                {services.data.map((s, i) => (
                  <div key={s.id} className="li">
                    <span className={`ico sm ${tones[i % tones.length]}`}><Icon name={s.icon} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="title">{tr(s.name)}</div>
                      <div className="meta">
                        <span><FileText />{tr(s.documents)}</span>
                        <span><Timer />{tr(s.duration)}</span>
                        {s.fee && <span className="tag">{tr(s.fee)}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <DummyNote>{t('services.dummy')}</DummyNote>
          </section>

          <section id="portals">
            <SectionTitle title={t('services.portals')} />
            <div className="grid d-g-2">
              {links.data.map((l, i) => (
                <a key={l.id} className="card card-link" href={l.url} target="_blank" rel="noreferrer">
                  <span className={`ico sm ${['gold', '', 'blue'][i % 3]}`}><Icon name={l.icon} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="semi">{tr(l.name)}</div>
                    <div className="subtle" style={{ overflowWrap: 'anywhere' }}>{l.url.replace(/^https?:\/\//, '')}</div>
                  </div>
                  <ExternalLink className="muted" />
                </a>
              ))}
            </div>
          </section>
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          {office && (
            <>
              <div className="card" id="hours">
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <div className="bold">{t('services.hours')}</div>
                  {open
                    ? <span className="badge st-done"><CircleCheck />{t('services.openNow')}</span>
                    : <span className="badge st-pending"><Clock />{t('services.closedNow')}</span>}
                </div>
                <dl className="kv">
                  {office.hours.map((h, i) => <FragmentRow key={i} dt={tr(h.label)} dd={tr(h.value)} />)}
                </dl>
              </div>
              <div className="card">
                <div className="bold" style={{ marginBottom: 8 }}>{t('services.address')}</div>
                <p className="muted">{tr(office.address)}</p>
                <div className="grid g-2" style={{ marginTop: 14, gap: 10 }}>
                  {office.phone && <a className="btn btn-outline btn-sm" href={telHref(office.phone)}><Phone />{t('common.call')}</a>}
                  <Link className="btn btn-outline btn-sm" to="/about"><Navigation />{t('services.route')}</Link>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

function FragmentRow({ dt, dd }: { dt: string; dd: string }) {
  return <><dt>{dt}</dt><dd>{dd}</dd></>;
}

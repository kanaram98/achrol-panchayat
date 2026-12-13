import { Link, useParams } from 'react-router';
import { CircleCheck, ExternalLink, Files, Info, ListOrdered, MessageCircle, Phone, UserCheck } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useScheme, useVillage } from '../lib/data';
import { useLocalState, usePageTitle } from '../lib/hooks';
import { telHref } from '../lib/format';
import { whatsappShare } from '../lib/share';
import { Empty, Skeleton } from '../components/ui';
import { Icon, toneClass } from '../components/Icon';

export default function SchemeDetail() {
  const { id } = useParams();
  const { t, tr } = useLang();
  const { data: s, loading } = useScheme(id);
  const village = useVillage().data;
  // Ticked documents are saved on this phone only.
  const [ready, setReady] = useLocalState<number[]>(`achrol.docs.${id}`, []);
  usePageTitle(s ? tr(s.name) : t('schemes.title'));

  if (loading && !s) return <Skeleton h={200} count={2} />;
  if (!s || !s.active) return <Empty text={t('schemes.notFound')} />;

  const toggle = (i: number) => setReady(ready.includes(i) ? ready.filter((x) => x !== i) : [...ready, i]);
  const url = `${location.origin}/schemes/${s.id}`;

  return (
    <>
      <div className="crumbs" style={{ marginBottom: 16 }}>
        <Link to="/">{t('nav.home')}</Link> / <Link to="/schemes">{t('schemes.title')}</Link> / {tr(s.name)}
      </div>

      <section className="card card-l" style={{ background: 'linear-gradient(135deg,#fff8ea,#fff)', borderColor: '#f2d9ab', marginBottom: 24 }}>
        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          <span className={`ico lg ${toneClass(s.tone)}`} style={{ background: '#fff', boxShadow: 'var(--shadow)' }}><Icon name={s.icon} /></span>
          <div style={{ flex: 1 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="tag grey">{t(`schemes.levelLong.${s.level}`)}</span>
              <span className="tag">{t(`schemes.cat.${s.category}`)}</span>
            </div>
            <h1 style={{ fontSize: 26, marginTop: 8 }}>{tr(s.name)}</h1>
            <p className="muted" style={{ marginTop: 4 }}>{tr(s.description) || tr(s.summary)}</p>
          </div>
        </div>
        {s.highlights.length > 0 && (
          <div className="grid g-2 d-g-4" style={{ marginTop: 20, gap: 12 }}>
            {s.highlights.map((h, i) => (
              <div key={i} className="card flat" style={{ padding: 14 }}>
                <div className="subtle">{tr(h.label)}</div>
                <div className="bold" style={{ fontSize: 20 }}>{tr(h.value)}</div>
                <div className="xs muted">{tr(h.note)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="split">
        <div className="stack-l">
          <section className="card">
            <div className="section-title"><h2><span className="ico sm"><UserCheck /></span>{t('schemes.whoEligible')}</h2></div>
            <ul className="checklist">
              {s.eligibility.map((e, i) => <li key={i}><CircleCheck />{tr(e)}</li>)}
            </ul>
            {s.notEligible && (
              <div className="alert info" style={{ marginTop: 16 }}>
                <div className="ico"><Info /></div>
                <div className="small">{tr(s.notEligible)}</div>
              </div>
            )}
          </section>

          <section className="card">
            <div className="section-title">
              <h2><span className="ico sm gold"><Files /></span>{t('schemes.documents')}</h2>
              <span className="subtle">{t('schemes.readyCount', { done: ready.length, total: s.documents.length })}</span>
            </div>
            <div className="grid d-g-2" style={{ gap: 10 }}>
              {s.documents.map((d, i) => (
                <button key={i} className="card flat row" style={{ padding: '12px 14px', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}
                  onClick={() => toggle(i)} aria-pressed={ready.includes(i)}>
                  <span className={`cbox${ready.includes(i) ? ' on' : ''}`} />{tr(d)}
                </button>
              ))}
            </div>
            <p className="subtle" style={{ marginTop: 10 }}>{t('schemes.docsHint')}</p>
          </section>

          <section className="card">
            <div className="section-title"><h2><span className="ico sm blue"><ListOrdered /></span>{t('schemes.howToApply')}</h2></div>
            <ol className="numsteps">
              {s.howToApply.map((step, i) => (
                <li key={i}><div><div className="semi">{tr(step.title)}</div><div className="subtle">{tr(step.detail)}</div></div></li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <div className="card">
            <div className="bold">{t('schemes.needHelp')}</div>
            <p className="subtle" style={{ marginTop: 2 }}>{t('schemes.contactOffice')}</p>
            <div className="grid" style={{ gap: 10, marginTop: 16 }}>
              {s.officialUrl && (
                <a className="btn btn-primary btn-block" href={s.officialUrl} target="_blank" rel="noreferrer"><ExternalLink />{t('schemes.openPortal')}</a>
              )}
              {village?.office.phone && (
                <a className="btn btn-outline btn-block" href={telHref(village.office.phone)}><Phone />{t('schemes.callOffice')}</a>
              )}
              <button className="btn btn-wa btn-block" onClick={() => whatsappShare(`${tr(s.name)} — ${tr(s.summary)}`, url)}><MessageCircle />{t('common.sendWhatsapp')}</button>
            </div>
          </div>
          <p className="subtle xs">{t('schemes.disclaimer')}</p>
        </aside>
      </div>
    </>
  );
}

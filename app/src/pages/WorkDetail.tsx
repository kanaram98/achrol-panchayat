import { Link, useParams } from 'react-router';
import { Building2, ChevronRight, CircleCheck, Hash, History, Images, IndianRupee, MapPin, MessageSquareWarning } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useWork } from '../lib/data';
import { publicFileUrl } from '../lib/firebase';
import { longDate, money, shortDate, wardsLabel } from '../lib/format';
import { isLate, STAGES } from '../lib/works';
import { usePageTitle } from '../lib/hooks';
import { DummyNote, Empty, Progress, Skeleton, WorkStatus } from '../components/ui';
import type { Work } from '../types';

/** The six steps of a work: reached ones green, the running one blue. */
function Stages({ w }: { w: Work }) {
  const { t, lang } = useLang();
  const at = STAGES.indexOf(w.stage);
  return (
    <div className="stages" style={{ marginTop: 16 }} id="wd-stages">
      {STAGES.map((s, i) => {
        const day = w.stageDates?.[s];
        const now = s === 'ongoing' && w.stage === 'ongoing';
        let sub = '—';
        if (now) sub = day ? t('workDetail.since', { date: shortDate(day, lang) }) : '';
        else if (i <= at && day) sub = shortDate(day, lang);
        else if (s === 'done' && i > at && w.endDate) sub = t('workDetail.by', { date: shortDate(w.endDate, lang) });
        return <div key={s} className={now ? 'now' : i <= at ? 'done' : undefined}>{t(`works.stage.${s}`)}<small>{sub || '—'}</small></div>;
      })}
    </div>
  );
}

export default function WorkDetail() {
  const { id } = useParams();
  const { t, tr, lang } = useLang();
  const { data: w, loading, error } = useWork(id);
  usePageTitle(w ? tr(w.title) : t('works.title'));

  if (loading && !w) return <Skeleton h={200} count={2} />;
  // A hidden work cannot be read by villagers (the rules refuse it): same message as a missing one.
  if (!w || !w.visible || error) return <Empty text={t('workDetail.notFound')} />;

  const finished = w.stage === 'done' || w.stage === 'paid';
  const photos = [
    ...(w.photos?.before ?? []).map((p) => ({ p, label: t('works.before') })),
    ...(w.photos?.after ?? []).map((p) => ({ p, label: t('works.after') })),
  ];
  const timeline = [...(w.timeline ?? [])].sort((a, b) => b.at.toMillis() - a.at.toMillis());
  const where = [w.place, w.wards.length ? wardsLabel(w.wards, t) : null].filter(Boolean).join(', ');

  return (
    <>
      <div className="crumbs" style={{ marginBottom: 16 }}>
        <Link to="/">{t('nav.home')}</Link> / <Link to="/works">{t('works.title')}</Link> / {tr(w.title)}
      </div>

      <section className="card card-l" style={{ marginBottom: 24 }} id="wd-head">
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="tag">{wardsLabel(w.wards, t)}</span>
          <span className="tag grey">{t(`works.kind.${w.kind}`)}</span>
          <WorkStatus status={w.status} />
          {isLate(w) && <span className="xs late">{t('works.late')}</span>}
        </div>
        <h1 style={{ fontSize: 26, marginTop: 8 }}>{tr(w.title)}</h1>
        {w.description && <p className="muted" style={{ marginTop: 4 }}>{tr(w.description)}</p>}

        <div style={{ marginTop: 18 }}><Progress value={w.progress} /></div>
        <Stages w={w} />

        <div className="facts" id="wd-facts">
          <div className="card flat" style={{ padding: 14 }}><div className="subtle">{t('workDetail.sanctioned')}</div><div className="bold" style={{ fontSize: 20 }}>{money(w.sanctionedAmount, lang)}</div></div>
          <div className="card flat" style={{ padding: 14 }}><div className="subtle">{t('workDetail.spent')}</div><div className="bold" style={{ fontSize: 20 }}>{money(w.spentAmount ?? 0, lang)}</div></div>
          <div className="card flat" style={{ padding: 14 }}><div className="subtle">{t('workDetail.fund')}</div><div className="bold" style={{ fontSize: 17 }}>{t(`works.fund.${w.fund}`)}</div></div>
          <div className="card flat" style={{ padding: 14 }}>
            <div className="subtle">{finished ? t('workDetail.finished') : t('workDetail.finish')}</div>
            <div className="bold" style={{ fontSize: 17 }}>{w.endDate ? longDate(w.endDate, lang) : '—'}</div>
          </div>
        </div>
      </section>

      <div className="split">
        <div className="stack-l">
          <section className="card" id="wd-photos">
            <div className="section-title"><h2><span className="ico sm"><Images /></span>{t('workDetail.photos')}</h2></div>
            {photos.length === 0 ? <p className="small muted">{t('workDetail.noPhotos')}</p> : (
              <div className="wk-gal">
                {photos.map(({ p, label }) => (
                  <a key={p} className="work-ph" href={publicFileUrl(p)} target="_blank" rel="noreferrer">
                    <img src={publicFileUrl(p)} alt={`${tr(w.title)} — ${label}`} loading="lazy" /><span className="ph-note">{label}</span>
                  </a>
                ))}
              </div>
            )}
          </section>
          <section className="card" id="wd-timeline">
            <div className="section-title"><h2><span className="ico sm gold"><History /></span>{t('workDetail.history')}</h2></div>
            {timeline.length === 0 ? <p className="small muted">{t('workDetail.noHistory')}</p> : (
              <div className="timeline">
                {timeline.map((e, i) => (
                  <div key={i} className="tl done">
                    <div className="dot"><CircleCheck /></div>
                    <div><div className="t small">{tr(e.text)}</div><div className="d">{longDate(e.at, lang)}</div></div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="stack-l">
          <section className="card" style={{ background: 'linear-gradient(135deg,#fff8ea,#fff)', borderColor: '#f2d9ab' }}>
            <div className="bold" style={{ marginBottom: 6 }}>{t('workDetail.problem')}</div>
            <p className="small muted">{t('workDetail.problemSub')}</p>
            <Link className="btn btn-primary btn-block" style={{ marginTop: 12 }} to="/complaint" id="wd-complain"><MessageSquareWarning />{t('workDetail.complain')}</Link>
          </section>
          {(w.agency || w.sanctionNo || where) && (
            <section className="card" id="wd-info">
              <div className="bold" style={{ marginBottom: 8 }}>{t('workDetail.info')}</div>
              <ul className="checklist small">
                {w.agency && <li><Building2 /><span>{t('workDetail.agency', { v: w.agency })}</span></li>}
                {w.sanctionNo && <li><Hash /><span>{t('workDetail.sanctionNo', { v: w.sanctionNo })}</span></li>}
                {where && <li><MapPin /><span>{where}</span></li>}
              </ul>
            </section>
          )}
          <Link className="card row" style={{ gap: 12 }} to={`/budget?fy=${w.fy}`}>
            <span className="ico sm"><IndianRupee /></span>
            <div style={{ flex: 1 }}><div className="small semi">{t('works.seeBudget')}</div><div className="xs muted">{t('works.seeBudgetSub')}</div></div>
            <ChevronRight style={{ color: 'var(--ink-3)' }} />
          </Link>
        </aside>
      </div>
      <DummyNote>{t('workDetail.dummy')}</DummyNote>
    </>
  );
}

import { Link, useParams } from 'react-router';
import { Calendar, CalendarPlus, FileText, MapPin, MessageCircle, Share2, UserRound, Volume2 } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useNotice, useNotices } from '../lib/data';
import { isFuture, longDate, timeOfDay, wardsLabel } from '../lib/format';
import { downloadReminder, shareOrCopy, whatsappShare } from '../lib/share';
import { usePageTitle, useToast } from '../lib/hooks';
import { Empty, NoticeRow, SectionTitle, Skeleton, noticeMeta } from '../components/ui';
import { RichText } from '../components/RichText';
import { publicFileUrl } from '../lib/firebase';

export default function NoticeDetail() {
  const { id } = useParams();
  const { t, tr, lang } = useLang();
  const { data: n, loading } = useNotice(id);
  const others = useNotices(6).data.filter((o) => o.id !== id && o.category !== 'box').slice(0, 3);
  const toast = useToast();
  usePageTitle(n ? t(`notice.cat.${n.category}`) : t('notices.title'));

  if (loading && !n) return <Skeleton h={220} count={2} />;
  if (!n || n.status !== 'published') return <Empty text={t('notices.notFound')} />;

  const url = `${location.origin}/notices/${n.id}`;
  const ev = n.event;

  async function onShare() {
    const r = await shareOrCopy(tr(n!.title), url);
    if (r === 'copied') toast(t('common.linkCopied'));
  }

  return (
    <>
      <div className="crumbs" style={{ marginBottom: 16 }}>
        <Link to="/">{t('nav.home')}</Link> / <Link to="/notices">{t('notices.title')}</Link> / {t(`notice.cat.${n.category}`)}
      </div>
      <div className="split">
        <article className="card card-l">
          <div className="row wrap" style={{ gap: 8 }}>
            <span className={`tag ${noticeMeta[n.category].tag}`}>{noticeMeta[n.category].icon}{t(`notice.cat.${n.category}`)}</span>
            {n.wards.length > 0 && <span className="tag grey">{wardsLabel(n.wards, t)}</span>}
            {n.pinned && <span className="tag red">{t('notice.important')}</span>}
          </div>
          <h1 style={{ fontSize: 26, marginTop: 12 }}>{tr(n.title)}</h1>
          <div className="row wrap subtle" style={{ gap: '6px 16px', marginTop: 10 }}>
            <span className="row" style={{ gap: 6 }}><Calendar />{longDate(n.publishedAt, lang)}</span>
            {n.source && <span className="row" style={{ gap: 6 }}><UserRound />{tr(n.source)}</span>}
          </div>

          {n.audioPath && (
            <div className="audio" style={{ marginTop: 18 }}>
              <span className="play"><Volume2 /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="semi small" style={{ color: 'var(--green-800)' }}>{t('notice.listenFull')}</div>
                <audio controls preload="none" src={publicFileUrl(n.audioPath)} style={{ width: '100%', marginTop: 6 }} />
              </div>
            </div>
          )}

          <div style={{ marginTop: 20, fontSize: 17, lineHeight: 1.75 }}>
            <RichText text={tr(n.body)} />
          </div>

          {n.attachments.map((a) => (
            <div key={a.path} className="card flat row" style={{ marginTop: 20, background: 'var(--bg)' }}>
              <span className="ico sm red"><FileText /></span>
              <div style={{ flex: 1 }}><div className="semi">{a.name}</div><div className="subtle">{a.type.toUpperCase()}</div></div>
              <a className="btn btn-outline btn-sm" href={publicFileUrl(a.path)} target="_blank" rel="noreferrer">{t('common.download')}</a>
            </div>
          ))}

          <div className="divider" style={{ margin: '22px 0' }} />
          <div className="grid d-g-3">
            <button className="btn btn-wa" onClick={() => whatsappShare(tr(n.title), url)}><MessageCircle />{t('common.sendWhatsapp')}</button>
            {ev && isFuture(ev.at) && (
              <button className="btn btn-outline" onClick={() => downloadReminder({ id: n.id, title: tr(n.title), start: ev.at.toDate(), end: ev.endAt?.toDate(), place: tr(ev.place), url })}>
                <CalendarPlus />{t('common.remind')}
              </button>
            )}
            <button className="btn btn-outline" onClick={onShare}><Share2 />{t('common.share')}</button>
          </div>
        </article>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          {ev && (
            <div className="card">
              <div className="bold" style={{ marginBottom: 12 }}>{n.category === 'gramsabha' ? t('notice.meetingInfo') : t('notice.eventInfo')}</div>
              <dl className="kv">
                <dt>{t('notice.date')}</dt><dd>{longDate(ev.at, lang, true)}</dd>
                <dt>{t('notice.time')}</dt><dd>{timeOfDay(ev.at, lang)}{ev.endAt ? ` – ${timeOfDay(ev.endAt, lang)}` : ''}</dd>
                <dt>{t('notice.place')}</dt><dd>{tr(ev.place)}</dd>
                {ev.chair && <><dt>{t('notice.chair')}</dt><dd>{tr(ev.chair)}</dd></>}
              </dl>
              {n.category === 'gramsabha' && (
                <Link className="btn btn-outline btn-sm btn-block" style={{ marginTop: 14 }} to="/about"><MapPin />{t('notice.seeMap')}</Link>
              )}
            </div>
          )}
          {others.length > 0 && (
            <div>
              <SectionTitle title={<span style={{ fontSize: 18 }}>{t('notice.others')}</span>} />
              <div className="list">{others.map((o) => <NoticeRow key={o.id} n={o} small />)}</div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

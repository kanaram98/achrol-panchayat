import { Link } from 'react-router';
import {
  ArrowRight, CalendarPlus, Download, Hammer, Images, Landmark, LayoutGrid, LockOpen, Lock,
  Megaphone, MessageCircle, MessageSquareExclamationPoint, ScrollText, Siren, Smartphone, Sun, Users,
} from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBox, useContacts, useNotices, useSchemes, useWorks } from '../lib/data';
import { isFuture, money, relDay, timeOfDay, wardsLabel } from '../lib/format';
import { downloadReminder, whatsappShare } from '../lib/share';
import { useInstall, usePageTitle, useToast } from '../lib/hooks';
import { DateBlock, EmergencyTiles, LoadError, NoticeRow, Progress, SectionTitle, Skeleton, WorkStatus } from '../components/ui';
import { Icon, toneClass } from '../components/Icon';
import { HeroScene } from '../components/HeroScene';
import type { BoxSettings, Notice } from '../types';
import { currentFY } from '../lib/format';

export function useBoxLine(box: BoxSettings | null) {
  const { t, lang } = useLang();
  if (!box) return '';
  if (!box.isOpen) return t('box.closedNow');
  if (!box.closesAt) return t('box.openNow');
  let day = relDay(box.closesAt, lang, t);
  // Mid-sentence in English: "open until today 5 PM", not "Today" (dates like "12 Dec" stay as they are).
  if (lang === 'en' && [t('time.today'), t('time.tomorrow')].includes(day)) day = day.toLowerCase();
  return t('box.openUntil', { when: `${day} ${timeOfDay(box.closesAt, lang)}` });
}

function GramSabhaCard({ n, compact }: { n: Notice; compact?: boolean }) {
  const { t, tr, lang } = useLang();
  const ev = n.event!;
  return (
    <>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <DateBlock at={ev.at} />
        <div style={{ flex: 1 }}>
          {compact && <span className="tag gold"><Landmark />{t('notice.cat.gramsabha')}</span>}
          <Link to={`/notices/${n.id}`} className="bold" style={{ display: 'block', marginTop: compact ? 6 : 0 }}>{tr(n.title)}</Link>
          <div className="subtle">{timeOfDay(ev.at, lang)} · {tr(ev.place)}</div>
        </div>
      </div>
      <div className="grid g-2" style={{ marginTop: 14, gap: 10 }}>
        <button className="btn btn-outline btn-sm" onClick={() => downloadReminder({ id: n.id, title: tr(n.title), start: ev.at.toDate(), place: tr(ev.place), url: `${location.origin}/notices/${n.id}` })}>
          <CalendarPlus />{t('common.remind')}
        </button>
        <button className="btn btn-wa btn-sm" onClick={() => whatsappShare(tr(n.title), `${location.origin}/notices/${n.id}`)}>
          <MessageCircle />WhatsApp
        </button>
      </div>
    </>
  );
}

export default function Home() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('nav.home'));
  const box = useBox().data;
  const notices = useNotices(20);
  const schemes = useSchemes();
  const works = useWorks(currentFY());
  const contacts = useContacts();
  const install = useInstall();
  const toast = useToast();
  const boxLine = useBoxLine(box);

  const urgent = notices.data.find((n) => n.category === 'urgent' && (!n.expiresAt || isFuture(n.expiresAt)));
  const gramSabha = notices.data
    .filter((n) => n.category === 'gramsabha' && n.event && isFuture(n.event.at))
    .sort((a, b) => a.event!.at.toMillis() - b.event!.at.toMillis())[0];
  const latest = notices.data.slice().sort((a, b) => b.publishedAt.toMillis() - a.publishedAt.toMillis()).slice(0, 4);
  const featured = schemes.data.filter((s) => s.featured).slice(0, 3);
  const ongoing = works.data.filter((w) => w.status === 'ongoing').slice(0, 2);

  const quick = [
    { to: '/notices', icon: <Megaphone />, tone: '', label: t('nav.notices') },
    { to: '/schemes', icon: <ScrollText />, tone: 'gold', label: t('nav.schemes') },
    { to: '/complaint', icon: <MessageSquareExclamationPoint />, tone: 'red', label: t('home.quick.complaint') },
    { to: '/gallery', icon: <Images />, tone: 'blue', label: t('more.gallery') },
    { to: '/team', icon: <Users />, tone: '', label: t('more.team') },
    { to: '/contacts', icon: <Siren />, tone: 'red', label: t('home.quick.emergency') },
    { to: '/works', icon: <Hammer />, tone: 'gold', label: t('nav.works') },
    { to: '/more', icon: <LayoutGrid />, tone: 'blue', label: t('home.quick.more') },
  ];

  async function onInstall() {
    if (install.canPrompt) {
      if (await install.prompt()) toast(t('install.done'));
    } else {
      toast(t('install.howTo'));
    }
  }

  return (
    <div className="stack-l">
      <section className="hero">
        <div className="hello"><Sun /> {t('home.hello')}</div>
        <h1>{t('home.title')}</h1>
        <p>{t('home.sub')}</p>
        <div className="actions">
          <Link className="btn btn-accent" to="/complaint"><MessageSquareExclamationPoint />{t('home.fileComplaint')}</Link>
          <Link className="btn btn-ghost-light" to="/schemes"><ScrollText />{t('home.seeSchemes')}</Link>
        </div>
        {box && (
          <div className="row xs semi" style={{ marginTop: 14, gap: 6, color: '#bfe0cc' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: box.isOpen ? '#4ade80' : '#9fb5aa', boxShadow: box.isOpen ? '0 0 0 3px rgba(74,222,128,.25)' : 'none' }} />
            {boxLine}
          </div>
        )}
        <HeroScene />
      </section>

      {notices.error && <LoadError />}

      {urgent && (
        <Link className="alert" to={`/notices/${urgent.id}`}>
          <div className="ico"><Megaphone /></div>
          <div>
            <b>{t('home.urgent')}:</b> {tr(urgent.title)}
            <div className="xs" style={{ marginTop: 2, opacity: 0.8 }}>
              {relDay(urgent.publishedAt, lang, t, true)}{urgent.source ? ` · ${tr(urgent.source)}` : ''}
              {urgent.wards.length > 0 ? ` · ${wardsLabel(urgent.wards, t)}` : ''}
            </div>
          </div>
        </Link>
      )}

      <section>
        <SectionTitle title={t('home.services')} />
        <div className="quick">
          {quick.map((q) => (
            <Link key={q.to} to={q.to}><span className={`ico ${q.tone}`}>{q.icon}</span>{q.label}</Link>
          ))}
        </div>
      </section>

      {gramSabha && (
        <section className="only-m">
          <div className="card"><GramSabhaCard n={gramSabha} compact /></div>
        </section>
      )}

      <div className="split">
        <div className="stack-l">
          <section>
            <SectionTitle title={t('home.latestNotices')} to="/notices" linkText={t('common.seeAll')} />
            {notices.loading && !notices.data.length ? <Skeleton /> : (
              <div className="list">{latest.map((n) => <NoticeRow key={n.id} n={n} />)}</div>
            )}
          </section>

          <section>
            <SectionTitle title={t('home.mainSchemes')} to="/schemes" linkText={t('home.allSchemes')} />
            {schemes.loading && !schemes.data.length ? <Skeleton h={150} count={1} /> : (
              <div className="hscroll">
                {featured.map((s) => (
                  <Link key={s.id} className="card" to={`/schemes/${s.id}`}>
                    <span className={`ico ${toneClass(s.tone)}`}><Icon name={s.icon} /></span>
                    <div className="bold" style={{ marginTop: 12 }}>{tr(s.name)}</div>
                    <p className="subtle" style={{ marginTop: 4 }}>{tr(s.summary)}</p>
                    <div className="row small semi" style={{ marginTop: 12, color: 'var(--green-700)' }}>{t('schemes.eligibilityDocs')} <ArrowRight /></div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {ongoing.length > 0 && (
            <section>
              <SectionTitle title={t('home.ongoingWorks')} to="/works" linkText={t('home.allWorks')} />
              <div className="grid d-g-2">
                {ongoing.map((w) => (
                  <Link key={w.id} className="card" to={`/works/${w.id}`}>
                    <div className="row-between"><span className="tag">{wardsLabel(w.wards, t)}</span><WorkStatus status={w.status} /></div>
                    <div className="bold" style={{ marginTop: 10 }}>{tr(w.title)}</div>
                    <div className="row-between small" style={{ marginTop: 10 }}>
                      <span className="muted">{t('works.cost')} {money(w.sanctionedAmount, lang)}</span>
                    </div>
                    <div style={{ marginTop: 6 }}><Progress value={w.progress} /></div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="stack-l sticky">
          {gramSabha && (
            <div className="card hide-m">
              <div className="section-title" style={{ marginBottom: 14 }}><h2 style={{ fontSize: 18 }}>{t('home.nextGramSabha')}</h2></div>
              <GramSabhaCard n={gramSabha} />
            </div>
          )}

          {box && (
            <div className="card" style={{ borderColor: box.isOpen ? 'var(--green-200)' : undefined }}>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <h2 style={{ fontSize: 18 }}>{t('box.title')}</h2>
                {box.isOpen
                  ? <span className="badge st-done"><LockOpen />{t('box.openBadge')}</span>
                  : <span className="badge" style={{ background: 'var(--line-2)', color: 'var(--ink-2)' }}><Lock />{t('box.closedBadge')}</span>}
              </div>
              <p className="subtle">{box.isOpen ? (tr(box.message) || boxLine) : (tr(box.nextOpening) || t('box.closedHint'))}</p>
              <Link className="btn btn-primary btn-block" style={{ marginTop: 12 }} to="/complaint">
                <MessageSquareExclamationPoint />{box.isOpen ? t('home.fileComplaint') : t('box.rules')}
              </Link>
            </div>
          )}

          <div className="card">
            <SectionTitle title={<span style={{ fontSize: 18 }}>{t('home.emergency')}</span>} to="/contacts" linkText={t('common.all')} />
            <EmergencyTiles contacts={contacts.data} />
          </div>

          {!install.installed && (
            <div className="card" style={{ background: 'var(--green-50)', borderColor: 'var(--green-200)' }}>
              <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
                <img className="hide-m" src="/icons/icon-192.png" alt="" width={72} height={72} style={{ borderRadius: 16, flex: 'none' }} />
                <div>
                  <span className="ico sm only-m" style={{ marginBottom: 8 }}><Smartphone /></span>
                  <div className="bold">{t('install.title')}</div>
                  <p className="subtle" style={{ marginTop: 4 }}>{t('install.text')}</p>
                  <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={onInstall}><Download />{t('install.button')}</button>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

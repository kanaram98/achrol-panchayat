import { useState, type ReactNode } from 'react';
import { Droplets, Landmark, ScrollText, Tent, TriangleExclamationPoint } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useNotices } from '../lib/data';
import { isFuture, isWithinDays, timeOfDay } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { DateBlock, Empty, LoadError, NoticeRow, PageHead, SectionTitle, Skeleton } from '../components/ui';
import type { Notice, NoticeCategory } from '../types';
import { Link } from 'react-router';

type Filter = 'all' | 'urgent' | 'gramsabha' | 'scheme' | 'camp' | 'utility';
const FILTERS: { id: Filter; icon?: ReactNode; match: (c: NoticeCategory) => boolean }[] = [
  { id: 'all', match: () => true },
  { id: 'urgent', icon: <TriangleExclamationPoint />, match: (c) => c === 'urgent' },
  { id: 'gramsabha', icon: <Landmark />, match: (c) => c === 'gramsabha' },
  { id: 'scheme', icon: <ScrollText />, match: (c) => c === 'scheme' },
  { id: 'camp', icon: <Tent />, match: (c) => c === 'camp' },
  { id: 'utility', icon: <Droplets />, match: (c) => c === 'water' || c === 'electricity' },
];

export default function Notices() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('notices.title'));
  const [max, setMax] = useState(30);
  const [filter, setFilter] = useState<Filter>('all');
  const notices = useNotices(max);

  const match = FILTERS.find((f) => f.id === filter)!.match;
  const list = notices.data
    .filter((n) => match(n.category))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.toMillis() - a.publishedAt.toMillis());
  const thisWeek = list.filter((n) => isWithinDays(n.publishedAt, 7));
  const older = list.filter((n) => !isWithinDays(n.publishedAt, 7));
  const upcoming = notices.data
    .filter((n): n is Notice & { event: NonNullable<Notice['event']> } => !!n.event && isFuture(n.event.endAt ?? n.event.at))
    .sort((a, b) => a.event.at.toMillis() - b.event.at.toMillis())
    .slice(0, 4);

  return (
    <>
      <PageHead title={t('notices.title')} sub={t('notices.sub')} />
      <div className="split">
        <div>
          <div className="chips" style={{ marginBottom: 16 }} role="tablist">
            {FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} className={`chip${filter === f.id ? ' on' : ''}`} onClick={() => setFilter(f.id)}>
                {f.icon}{t(`notices.filter.${f.id}`)}
              </button>
            ))}
          </div>

          {notices.error && <LoadError />}
          {notices.loading && !notices.data.length ? <Skeleton count={5} /> : list.length === 0 ? (
            <Empty text={t('notices.empty')} />
          ) : (
            <>
              {thisWeek.length > 0 && (
                <>
                  <div className="subtle semi" style={{ margin: '4px 0 8px' }}>{t('notices.thisWeek')}</div>
                  <div className="list">{thisWeek.map((n) => <NoticeRow key={n.id} n={n} showSummary />)}</div>
                </>
              )}
              {older.length > 0 && (
                <>
                  <div className="subtle semi" style={{ margin: '20px 0 8px' }}>{t('notices.older')}</div>
                  <div className="list">{older.map((n) => <NoticeRow key={n.id} n={n} />)}</div>
                </>
              )}
              {notices.data.length >= max && (
                <div style={{ textAlign: 'center', marginTop: 16 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setMax(max + 30)}>{t('notices.more')}</button>
                </div>
              )}
            </>
          )}
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <div className="card">
            <SectionTitle title={<span style={{ fontSize: 18 }}>{t('notices.upcoming')}</span>} />
            {upcoming.length === 0 ? <p className="subtle">{t('notices.noUpcoming')}</p> : (
              <div className="stack">
                {upcoming.map((n) => (
                  <Link key={n.id} to={`/notices/${n.id}`} className="row" style={{ alignItems: 'flex-start' }}>
                    <DateBlock at={n.event.at} />
                    <div>
                      <div className="semi">{tr(n.title)}</div>
                      <div className="subtle">
                        {timeOfDay(n.event.at, lang)}{n.event.endAt ? ` – ${timeOfDay(n.event.endAt, lang)}` : ''} · {tr(n.event.place)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}

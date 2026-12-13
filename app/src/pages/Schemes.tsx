import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Info, Search } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useSchemes } from '../lib/data';
import { usePageTitle } from '../lib/hooks';
import { Empty, LoadError, PageHead, Skeleton } from '../components/ui';
import { Icon, toneClass } from '../components/Icon';
import type { SchemeCategory } from '../types';

export const categoryIcon: Record<SchemeCategory, string> = {
  housing: 'house', employment: 'shovel', farmer: 'wheat', pension: 'hand-heart', health: 'heart-pulse',
  education: 'graduation-cap', 'women-child': 'baby', sanitation: 'bath', food: 'package', energy: 'flame',
};

export default function Schemes() {
  const { t, tr } = useLang();
  usePageTitle(t('schemes.title'));
  const schemes = useSchemes();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<SchemeCategory | 'all'>('all');

  const categories = useMemo(() => {
    const seen = new Map<SchemeCategory, number>();
    schemes.data.forEach((s) => seen.set(s.category, (seen.get(s.category) ?? 0) + 1));
    return [...seen.keys()];
  }, [schemes.data]);

  const needle = q.trim().toLowerCase();
  const list = schemes.data.filter((s) =>
    (cat === 'all' || s.category === cat) &&
    (!needle || [s.name.hi, s.name.en, s.summary.hi, s.summary.en].some((v) => v?.toLowerCase().includes(needle))),
  );

  return (
    <>
      <PageHead title={t('schemes.title')} sub={t('schemes.sub')} />

      <label className="search" style={{ marginBottom: 16 }}>
        <Search />
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('schemes.search')}
          aria-label={t('schemes.search')}
          style={{ border: 0, outline: 0, flex: 1, minHeight: 46, background: 'transparent', color: 'var(--ink)' }}
        />
      </label>
      <div className="chips" style={{ marginBottom: 20 }}>
        <button className={`chip${cat === 'all' ? ' on' : ''}`} onClick={() => setCat('all')}>{t('schemes.all', { n: schemes.data.length })}</button>
        {categories.map((c) => (
          <button key={c} className={`chip${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}>
            <Icon name={categoryIcon[c]} />{t(`schemes.cat.${c}`)}
          </button>
        ))}
      </div>

      {schemes.error && <LoadError />}
      {schemes.loading && !schemes.data.length ? <Skeleton h={160} count={3} /> : list.length === 0 ? (
        <Empty text={t('schemes.none')} />
      ) : (
        <div className="grid d-g-3">
          {list.map((s) => (
            <Link key={s.id} className="card scheme" to={`/schemes/${s.id}`}>
              <div className="row-between">
                <span className={`ico ${toneClass(s.tone)}`}><Icon name={s.icon} /></span>
                <span className="tag grey">{t(`schemes.level.${s.level}`)}</span>
              </div>
              <div className="bold" style={{ marginTop: 12 }}>{tr(s.name)}</div>
              <p className="subtle">{tr(s.summary)}</p>
              <div className="foot"><span className="small semi" style={{ color: 'var(--green-700)' }}>{t('schemes.eligibilityDocs')}</span><ArrowRight /></div>
            </Link>
          ))}
        </div>
      )}

      <p className="subtle" style={{ marginTop: 20, display: 'flex', gap: 8, alignItems: 'flex-start' }}><Info />{t('schemes.disclaimer')}</p>
    </>
  );
}

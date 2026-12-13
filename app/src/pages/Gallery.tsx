import { useState } from 'react';
import { Image as ImageIcon, Play } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useGallery } from '../lib/data';
import { publicFileUrl } from '../lib/firebase';
import { shortDate } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { DummyNote, Empty, LoadError, PageHead, Skeleton } from '../components/ui';

export default function Gallery() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('gallery.title'));
  const { data, loading, error } = useGallery();
  const [album, setAlbum] = useState<string>('all');
  const albums = [...new Set(data.map((g) => g.album?.hi).filter((a): a is string => !!a))];
  const list = data.filter((g) => album === 'all' || g.album?.hi === album);

  return (
    <>
      <PageHead title={t('gallery.title')} sub={t('gallery.sub')} />
      <div className="chips" style={{ marginBottom: 18 }}>
        <button className={`chip${album === 'all' ? ' on' : ''}`} onClick={() => setAlbum('all')}>{t('common.all')}</button>
        {albums.map((a) => {
          const item = data.find((g) => g.album?.hi === a)!;
          return <button key={a} className={`chip${album === a ? ' on' : ''}`} onClick={() => setAlbum(a)}>{tr(item.album)}</button>;
        })}
      </div>

      {error && <LoadError />}
      {loading && !data.length ? <Skeleton h={150} count={3} /> : list.length === 0 ? <Empty text={t('gallery.none')} /> : (
        <div className="gal">
          {list.map((g) => {
            const size = album === 'all' ? (g.featured ? ' big' : g.wide ? ' wide' : '') : '';
            const cap = [tr(g.caption), g.takenAt ? shortDate(g.takenAt, lang) : '', g.count ? t('gallery.photos', { n: g.count }) : ''].filter(Boolean).join(' · ');
            return (
              <figure key={g.id} className={`ph ph${g.tone}${size}`} style={{ margin: 0 }}>
                {g.path ? <img src={publicFileUrl(g.path)} alt={tr(g.caption)} loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : (
                  <>
                    {g.featured && album === 'all' && <span className="ph-note">{t('gallery.sample')}</span>}
                    {g.kind === 'video' ? <span className="play-ov"><Play /></span> : <ImageIcon />}
                  </>
                )}
                <figcaption className="cap">{g.kind === 'video' ? `${t('gallery.video')}: ` : ''}{cap}</figcaption>
              </figure>
            );
          })}
        </div>
      )}
      <DummyNote>{t('gallery.dummy')}</DummyNote>
    </>
  );
}

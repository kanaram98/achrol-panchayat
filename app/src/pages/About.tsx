import { BookOpen, House, Map as MapIcon, Mountain, Navigation, Users } from 'lucide-react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLang } from '../lib/i18n';
import { useVillage } from '../lib/data';
import { num } from '../lib/format';
import { useOnline, usePageTitle } from '../lib/hooks';
import { DummyNote, LoadError, PageHead, SectionTitle, Skeleton } from '../components/ui';
import { Icon } from '../components/Icon';

// Leaflet's default marker images don't survive bundling; use a simple brand-coloured pin instead.
const pin = L.divIcon({
  className: '',
  html: '<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 0C6.7 0 0 6.6 0 14.8 0 26 15 40 15 40s15-14 15-25.2C30 6.6 23.3 0 15 0z" fill="#b5482a"/><circle cx="15" cy="15" r="6" fill="#fff"/></svg>',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
});

export default function About() {
  const { t, tr } = useLang();
  usePageTitle(t('more.about'));
  const online = useOnline();
  const { data: v, loading, error } = useVillage();

  if (error) return <LoadError />;
  if (loading && !v) return <Skeleton h={200} count={2} />;
  if (!v) return null;
  const { lat, lng } = v.office;
  const stats = [
    { icon: <Users />, label: t('about.population'), value: v.population },
    { icon: <House />, label: t('about.households'), value: v.households },
    { icon: <MapIcon />, label: t('about.wards'), value: v.wardCount },
    { icon: <BookOpen />, label: t('about.literacy'), value: v.literacy, suffix: '%' },
  ].filter((s) => s.value != null);

  return (
    <>
      <PageHead title={t('more.about')} sub={t('about.sub')} />

      <div className="ph ph1" style={{ height: 220, borderRadius: 'var(--radius-l)', marginBottom: 24 }}>
        <span className="ph-note">{t('about.photoLater')}</span><Mountain />
        <div className="cap" style={{ fontSize: 16 }}>{t('about.view')}</div>
      </div>

      <section className="grid g-2 d-g-4" style={{ marginBottom: 28 }}>
        {stats.map((s) => (
          <div key={s.label} className="card stat">
            <div className="label">{s.icon}{s.label}</div>
            <div className="num">{num(s.value!)}{s.suffix ?? ''}</div>
          </div>
        ))}
      </section>

      <div className="split">
        <div className="stack-l">
          <section className="card card-l">
            <SectionTitle title={t('about.intro')} />
            <p className="muted" style={{ lineHeight: 1.8 }}>{tr(v.about)}</p>
          </section>
          <section>
            <SectionTitle title={t('about.facilities')} />
            <div className="grid g-2 d-g-3">
              {v.facilities.map((f, i) => (
                <div key={i} className="card row">
                  <span className="ico sm"><Icon name={f.icon} /></span>
                  <div><div className="semi">{tr(f.name)}</div><div className="subtle">{tr(f.detail)}</div></div>
                </div>
              ))}
            </div>
            <DummyNote>{t('about.dummy')}</DummyNote>
          </section>
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          {lat != null && lng != null && (
            <div className="card">
              <SectionTitle title={<span style={{ fontSize: 18 }}>{t('about.map')}</span>} />
              {online ? (
                <div className="leaflet-wrap">
                  <MapContainer center={[lat, lng]} zoom={14} scrollWheelZoom={false} style={{ height: '100%' }}>
                    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <Marker position={[lat, lng]} icon={pin} />
                  </MapContainer>
                </div>
              ) : <p className="subtle">{t('about.mapOffline')}</p>}
              <p className="subtle" style={{ marginTop: 10 }}>{tr(v.office.address)} <span className="xs">({t('about.pinDummy')})</span></p>
              <a className="btn btn-outline btn-sm btn-block" style={{ marginTop: 10 }} href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`} target="_blank" rel="noreferrer">
                <Navigation />{t('about.directions')}
              </a>
            </div>
          )}
          <div className="card">
            <div className="bold" style={{ marginBottom: 10 }}>{t('about.admin')}</div>
            <dl className="kv">
              <dt>{t('about.district')}</dt><dd>{tr(v.district)}</dd>
              <dt>{t('about.state')}</dt><dd>{tr(v.state)}</dd>
              <dt>{t('about.block')}</dt><dd>{v.block ? tr(v.block) : t('about.toConfirm')}</dd>
              <dt>{t('about.pin')}</dt><dd>{v.pin ?? t('about.toConfirm')}</dd>
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Archive, ChevronRight, Clock, Download, ExternalLink, FileBadge, Hammer, Images, Landmark, Languages,
  MapPinned, Megaphone, MessageSquareExclamationPoint, ScrollText, ShieldCheck, Siren, Users, Vote,
} from 'lucide-react';
import { setLang, useLang } from '../lib/i18n';
import { useInstall, usePageTitle, useToast } from '../lib/hooks';
import { useStaffHint } from '../lib/staffHint';
import { PageHead, SectionTitle } from '../components/ui';

interface Item { to?: string; onClick?: () => void; icon: ReactNode; tone?: string; title: string; sub: string }

function Tile({ item }: { item: Item }) {
  const body = (
    <>
      <span className={`ico ${item.tone ?? ''}`}>{item.icon}</span>
      <div style={{ textAlign: 'left' }}><div className="bold">{item.title}</div><div className="subtle">{item.sub}</div></div>
    </>
  );
  return item.to
    ? <Link className="card card-link" to={item.to}>{body}</Link>
    : <button type="button" className="card card-link" onClick={item.onClick} style={{ font: 'inherit', color: 'inherit', cursor: 'pointer', width: '100%' }}>{body}</button>;
}

export default function More() {
  const { t, lang } = useLang();
  usePageTitle(t('more.title'));
  const install = useInstall();
  const toast = useToast();
  const staff = useStaffHint();

  async function doInstall() {
    if (install.installed) return toast(t('install.already'));
    if (!install.canPrompt) return toast(t('install.manual'));
    if (await install.prompt()) toast(t('install.done'));
  }

  const sections: { title: string; items: Item[] }[] = [
    {
      title: t('more.citizen'),
      items: [
        { to: '/complaint', icon: <MessageSquareExclamationPoint />, tone: 'red', title: t('more.complaint'), sub: t('more.complaintSub') },
        { to: '/complaint', icon: <Archive />, tone: 'blue', title: t('more.box'), sub: t('more.boxSub') },
        { to: '/schemes', icon: <ScrollText />, tone: 'gold', title: t('nav.schemes'), sub: t('more.schemesSub') },
        { to: '/services', icon: <FileBadge />, title: t('more.certificates'), sub: t('more.certificatesSub') },
      ],
    },
    {
      title: t('more.info'),
      items: [
        { to: '/notices', icon: <Megaphone />, title: t('nav.notices'), sub: t('more.noticesSub') },
        { to: '/team', icon: <Users />, title: t('more.team'), sub: t('more.teamSub') },
        { to: '/about', icon: <MapPinned />, tone: 'gold', title: t('more.about'), sub: t('more.aboutSub') },
        { to: '/gallery', icon: <Images />, tone: 'blue', title: t('gallery.title'), sub: t('more.gallerySub') },
      ],
    },
    {
      title: t('more.transparency'),
      items: [
        { to: '/works', icon: <Hammer />, tone: 'gold', title: t('works.title'), sub: t('more.worksSub') },
        { to: '/polls', icon: <Vote />, title: t('polls.title'), sub: t('more.pollsSub') },
        { to: '/notices', icon: <Landmark />, tone: 'blue', title: t('more.gramsabha'), sub: t('more.gramsabhaSub') },
        { to: '/services#hours', icon: <Clock />, title: t('services.hours'), sub: t('more.hoursSub') },
      ],
    },
    {
      title: t('more.help'),
      items: [
        { to: '/contacts', icon: <Siren />, tone: 'red', title: t('more.emergency'), sub: t('more.emergencySub') },
        { to: '/services#portals', icon: <ExternalLink />, tone: 'blue', title: t('services.portals'), sub: t('more.portalsSub') },
        { onClick: () => setLang(lang === 'hi' ? 'en' : 'hi'), icon: <Languages />, title: t('more.language'), sub: t('more.languageSub') },
        { onClick: doInstall, icon: <Download />, tone: 'gold', title: t('install.title'), sub: t('install.sub') },
      ],
    },
  ];

  return (
    <>
      <PageHead title={t('more.title')} sub={t('more.sub')} />
      <div className="stack-l">
        {sections.map((s) => (
          <section key={s.title}>
            <SectionTitle title={s.title} />
            <div className="grid d-g-4">{s.items.map((it) => <Tile key={it.title} item={it} />)}</div>
          </section>
        ))}

        <Link className="card card-link" to={staff ? '/staff' : '/staff/login'} data-staff-card style={{ background: 'var(--green-900)', color: '#fff', borderColor: 'var(--green-900)' }}>
          <span className="ico" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }}><ShieldCheck /></span>
          <div>
            <div className="bold">{staff ? t('staff.panel') : t('staff.login')}</div>
            <div className="xs" style={{ color: '#b9d3c4' }}>{staff ? t('nav.signedInAs', { name: staff.name }) : t('staff.loginSub')}</div>
          </div>
          <ChevronRight style={{ marginLeft: 'auto' }} />
        </Link>
      </div>
    </>
  );
}

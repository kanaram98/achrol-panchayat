// Villager layout: app bar (desktop top nav), mobile bottom nav, footer. Ported from design/prototype/js/layout.js.
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import {
  ArrowLeft, Bell, House, LayoutDashboard, LayoutGrid, LogIn, Megaphone, MessageSquareExclamationPoint, ScrollText, WifiOff,
} from 'lucide-react';
import { setLang, useLang } from '../lib/i18n';
import { TitleContext, ToastContext, useOnline } from '../lib/hooks';
import { useVillage } from '../lib/data';
import { phoneDisplay } from '../lib/format';
import { useStaffHint } from '../lib/staffHint';

/** Which top-level section a path belongs to (for the active nav item). */
function sectionOf(path: string): string {
  if (path === '/') return 'home';
  const first = path.split('/')[1];
  if (first === 'budget') return 'works';
  if (['notices', 'schemes', 'complaint', 'works', 'contacts'].includes(first)) return first;
  return 'more';
}
/** Main tabs show the brand; every other page shows "← title" on mobile. */
const TAB_PATHS = new Set(['/', '/notices', '/schemes', '/complaint', '/more']);

export default function Layout() {
  const { t, tr, lang } = useLang();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const online = useOnline();
  const village = useVillage().data;
  const staff = useStaffHint();
  const [title, setTitle] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const section = sectionOf(pathname);
  const hasBack = !TAB_PATHS.has(pathname);
  const showStrip = import.meta.env.VITE_DUMMY_BANNER !== 'false';

  const setPageTitle = useCallback((v: string) => setTitle(v), []);
  useEffect(() => {
    document.title = title ? `${title} · ${t('app.short')}` : t('app.name');
  }, [title, t]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const on = (s: string) => (s === section ? ' on' : '');
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/'));

  return (
    <TitleContext.Provider value={setPageTitle}>
      <ToastContext.Provider value={showToast}>
        <div className={hasBack ? 'has-back' : ''}>
          {showStrip && <div className="proto-strip">{t('app.strip')}</div>}
          <header className="appbar">
            <div className="wrapper">
              <Link className="brand" to="/" aria-label={t('app.name')}>
                <div className="logo">अ</div>
                <div>
                  <div className="brand-name">{t('app.village')}</div>
                  <div className="brand-sub">{t('app.sub')}</div>
                </div>
              </Link>
              <button className="back-title" onClick={back} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
                <ArrowLeft /><span className="t">{title}</span>
              </button>
              <nav className="topnav" aria-label={t('nav.main')}>
                <Link className={on('home')} to="/">{t('nav.home')}</Link>
                <Link className={on('notices')} to="/notices">{t('nav.noticesShort')}</Link>
                <Link className={on('schemes')} to="/schemes">{t('nav.schemesShort')}</Link>
                <Link className={on('complaint')} to="/complaint">{t('nav.complaint')}</Link>
                <Link className={`nav-opt${on('works')}`} to="/works">{t('nav.worksShort')}</Link>
                <Link className={`nav-opt${on('contacts')}`} to="/contacts">{t('nav.contacts')}</Link>
                <Link className={on('more')} to="/more">{t('nav.more')}</Link>
              </nav>
              <div className="spacer" />
              <div className="lang" role="group" aria-label={t('nav.language')}>
                <button className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')} aria-pressed={lang === 'hi'}>हिं</button>
                <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
              </div>
              <Link className="icon-btn" to="/notices" aria-label={t('nav.notices')}><Bell /></Link>
              {staff ? (
                <>
                  <Link className="btn btn-primary btn-sm hide-m" to="/staff" title={t('nav.signedInAs', { name: staff.name })} data-staff-panel><LayoutDashboard />{t('nav.staffPanel')}</Link>
                  <Link className="icon-btn only-m" to="/staff" aria-label={t('nav.staffPanel')} data-staff-panel><LayoutDashboard /></Link>
                </>
              ) : <Link className="btn btn-outline btn-sm hide-m" to="/staff/login" data-staff-login><LogIn />{t('nav.staffLogin')}</Link>}
            </div>
          </header>

          {!online && (
            <div className="wrapper" style={{ marginTop: 12 }}>
              <div className="alert offline" role="status">
                <div className="ico"><WifiOff /></div>
                <div className="small"><b style={{ color: 'var(--ink)' }}>{t('offline.title')}</b> {t('offline.text')}</div>
              </div>
            </div>
          )}

          <main><div className="wrapper"><Outlet /></div></main>

          <footer className="site-footer">
            <div className="wrapper">
              <div className="fgrid">
                <div>
                  <div className="row">
                    <div className="logo">अ</div>
                    <div><div className="bold" style={{ color: '#fff' }}>{t('app.village')}</div><div className="xs">{t('footer.tagline')}</div></div>
                  </div>
                  {village && <p style={{ marginTop: 12 }}>{tr(village.office.address)}</p>}
                </div>
                <div>
                  <h4>{t('footer.services')}</h4>
                  <Link to="/complaint">{t('footer.fileComplaint')}</Link>
                  <Link to="/services">{t('footer.certificates')}</Link>
                  <Link to="/schemes">{t('nav.schemes')}</Link>
                  <Link to="/polls">{t('more.polls')}</Link>
                </div>
                <div>
                  <h4>{t('footer.info')}</h4>
                  <Link to="/about">{t('more.about')}</Link>
                  <Link to="/team">{t('more.team')}</Link>
                  <Link to="/works">{t('more.works')}</Link>
                  <Link to="/gallery">{t('more.gallery')}</Link>
                </div>
                <div>
                  <h4>{t('footer.office')}</h4>
                  {village?.office.hours[0] && <p>{tr(village.office.hours[0].label)} · {tr(village.office.hours[0].value)}</p>}
                  {village?.office.phone && <p>{phoneDisplay(village.office.phone)}</p>}
                  {village?.office.email && <p>{village.office.email}</p>}
                </div>
              </div>
              <div className="fbottom">
                <span>© {new Date().getFullYear()} {t('app.village')}{showStrip ? ` · ${t('footer.dummy')}` : ''}</span>
                <span>{t('footer.version', { v: __APP_VERSION__ })}</span>
              </div>
            </div>
          </footer>

          <nav className="bottomnav" aria-label={t('nav.main')}>
            <NavLink className={`${on('home')}`} to="/" end><span className="ic"><House /></span>{t('nav.home')}</NavLink>
            <NavLink className={`${on('notices')}`} to="/notices"><span className="ic"><Megaphone /></span>{t('nav.noticesShort')}</NavLink>
            <NavLink className={`cta${on('complaint')}`} to="/complaint"><span className="ic"><MessageSquareExclamationPoint /></span>{t('nav.complaint')}</NavLink>
            <NavLink className={`${on('schemes')}`} to="/schemes"><span className="ic"><ScrollText /></span>{t('nav.schemesShort')}</NavLink>
            <NavLink className={`${on('more')}${section === 'works' || section === 'contacts' ? ' on' : ''}`} to="/more"><span className="ic"><LayoutGrid /></span>{t('nav.more')}</NavLink>
          </nav>

          {toast && <div className="toast" role="status">{toast}</div>}
          <ScrollRestoration />
        </div>
      </ToastContext.Provider>
    </TitleContext.Provider>
  );
}

// Staff panel shell (design/prototype/js/layout.js, admin part): sidebar on desktop, top bar and
// bottom nav on phones. The menu follows the member's role and the permissions the Pradhan gave.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import {
  Archive, ArrowLeft, ClipboardList, CircleUserRound, FileChartColumn, Files, History, Inbox, LayoutDashboard,
  Hammer, House, IndianRupee, LogOut, Map as MapIcon, Megaphone, Menu, Repeat, ShieldAlert, UserCog, Vote,
} from 'lucide-react';
import { setLang, useLang } from '../lib/i18n';
import { useBox } from '../lib/data';
import { Sheet } from '../components/ui';
import { can, isPradhan, logout, useStaffState } from './auth';
import { useAssigned, useComplaints } from './data';
import { useL, type LFn } from './l';
import { Avatar, Loading, roleText } from './ui';
import type { Member, Perm } from './types';

interface Item { to: string; icon: ReactNode; label: string; short?: string; count?: number; open?: boolean; group?: string }

function menuFor(me: Member, L: LFn, counts: { fresh: number; mine: number; boxOpen: boolean }): Item[] {
  const p = isPradhan(me);
  const has = (perm: Perm) => can(me, perm);
  const items: Item[] = [];
  if (p || has('complaints.assign')) items.push({ to: '/staff/dashboard', icon: <LayoutDashboard />, label: L('डैशबोर्ड', 'Dashboard'), short: L('डैशबोर्ड', 'Home') });
  else if (has('families.manage')) items.push({ to: '/staff/dashboard/village', icon: <LayoutDashboard />, label: L('डैशबोर्ड', 'Dashboard'), short: L('डैशबोर्ड', 'Home') });
  if (!p) items.push({ to: '/staff/mine', icon: <ClipboardList />, label: L('मुझे सौंपी गईं', 'Assigned to me'), short: L('सौंपी गईं', 'Assigned'), count: counts.mine || undefined });
  items.push({ to: '/staff/complaints', icon: <Inbox />, label: L('शिकायतें', 'Complaints'), short: L('शिकायतें', 'Complaints'), count: (p || has('complaints.assign')) ? counts.fresh || undefined : undefined });
  if (has('box.control')) items.push({ to: '/staff/box', icon: <Archive />, label: L('शिकायत पेटी', 'Complaint box'), short: L('पेटी', 'Box'), open: counts.boxOpen });
  if (has('notices.post')) items.push({ to: '/staff/notices', icon: <Megaphone />, label: L('सूचनाएं', 'Notices') });
  if (has('reports.view')) items.push({ to: '/staff/report', icon: <FileChartColumn />, label: L('ग्राम सभा रिपोर्ट', 'Gram Sabha report'), short: L('रिपोर्ट', 'Report') });
  const villageGroup = L('गांव', 'Village');
  if (has('families.manage')) {
    items.push(
      { to: '/staff/wards', icon: <MapIcon />, label: L('वार्ड', 'Wards'), group: villageGroup },
      { to: '/staff/families', icon: <House />, label: L('परिवार रजिस्टर', 'Family register'), short: L('परिवार', 'Families'), group: villageGroup },
    );
  }
  const money = L('कार्य व पैसा', 'Works & money');
  if (has('works.manage')) items.push({ to: '/staff/works', icon: <Hammer />, label: L('विकास कार्य', 'Development works'), short: L('कार्य', 'Works'), group: money });
  if (has('budget.manage')) items.push({ to: '/staff/budget', icon: <IndianRupee />, label: L('बजट', 'Budget'), group: money });
  const content = L('सामग्री', 'Content');
  if (has('content.edit')) items.push({ to: '/staff/content', icon: <Files />, label: L('योजनाएं, गैलरी, संपर्क…', 'Schemes, gallery, contacts…'), group: content });
  if (has('polls.manage')) items.push({ to: '/staff/polls', icon: <Vote />, label: L('मतदान', 'Polls'), group: content });
  if (p) {
    const only = L('केवल प्रधान', 'Pradhan only');
    items.push(
      { to: '/staff/members', icon: <UserCog />, label: L('सदस्य व अनुमतियां', 'Members & permissions'), short: L('सदस्य', 'Members'), group: only },
      { to: '/staff/activity', icon: <History />, label: L('गतिविधि लॉग', 'Activity log'), group: only },
      { to: '/staff/transfer', icon: <Repeat />, label: L('प्रधान पद सौंपें', 'Hand over Pradhan role'), group: only },
    );
  }
  items.push({ to: '/staff/profile', icon: <CircleUserRound />, label: L('मेरी प्रोफ़ाइल', 'My profile'), group: L('आप', 'You') });
  return items;
}

export function permText(me: Member, L: LFn): string {
  const names: Record<Perm, string> = {
    'notices.post': L('सूचना पोस्ट करना', 'post notices'),
    'box.control': L('शिकायत पेटी खोलना/बंद करना', 'open/close the complaint box'),
    'complaints.assign': L('शिकायत सौंपना', 'assign complaints'),
    'content.edit': L('सामग्री संपादन', 'edit content'),
    'polls.manage': L('मतदान संभालना', 'manage polls'),
    'reports.view': L('रिपोर्ट देखना', 'view reports'),
    'families.manage': L('परिवार रजिस्टर', 'family register'),
    'works.manage': L('विकास कार्य', 'development works'),
    'budget.manage': L('बजट', 'budget'),
  };
  const list = (Object.keys(names) as Perm[]).filter((p) => me.perms?.[p]).map((p) => names[p]);
  if (me.role === 'ward') list.unshift(L('सभी नाम वाली शिकायतें देखना · सौंपी गई शिकायत अपडेट करना', 'see named complaints · update assigned ones'));
  return list.join(' · ') || L('सौंपी गई शिकायतें अपडेट करना', 'update complaints assigned to you');
}

export default function Shell() {
  const state = useStaffState();
  const { pathname } = useLocation();
  if (state.status === 'loading') return <div className="admin-main"><Loading /></div>;
  if (state.status === 'out') return <Navigate to={`/staff/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (state.status === 'denied') return <Denied reason={state.reason} />;
  return <SignedIn me={state.me} />;
}

function Denied({ reason }: { reason: 'not-a-member' | 'member-inactive' }) {
  const L = useL();
  return (
    <div className="admin-main" style={{ maxWidth: 520, margin: '40px auto' }}>
      <div className="card card-l" style={{ textAlign: 'center' }}>
        <span className="ico lg red" style={{ margin: '0 auto' }}><ShieldAlert /></span>
        <h1 style={{ fontSize: 22, marginTop: 14 }}>
          {reason === 'member-inactive' ? L('आपका खाता निष्क्रिय है', 'Your account is inactive') : L('यह नंबर पंचायत टीम में नहीं है', 'This number is not in the panchayat team')}
        </h1>
        <p className="subtle" style={{ marginTop: 6 }}>{L('प्रधान से संपर्क करें।', 'Please contact the Pradhan.')}</p>
        <div className="row" style={{ justifyContent: 'center', gap: 10, marginTop: 18 }}>
          <button className="btn btn-outline" onClick={() => void logout()}><LogOut />{L('लॉग आउट', 'Log out')}</button>
          <Link className="btn btn-primary" to="/">{L('ऐप पर जाएं', 'Go to the app')}</Link>
        </div>
      </div>
    </div>
  );
}

function SignedIn({ me }: { me: Member }) {
  const L = useL();
  const { lang } = useLang();
  const title = useOutletContext<string>();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [more, setMore] = useState(false);
  const box = useBox().data;
  const complaints = useComplaints(me, 300);
  const assigned = useAssigned(me.uid);
  const counts = {
    fresh: complaints.data.filter((c) => c.status === 'new').length,
    mine: assigned.data.filter((c) => c.status === 'assigned' || c.status === 'in_progress').length,
    boxOpen: !!box?.isOpen,
  };
  const items = menuFor(me, L, counts);
  const isOn = (to: string) => pathname === to || pathname.startsWith(`${to}/`);
  const depth = pathname.split('/').filter(Boolean).length;
  const showBack = depth > 2 && !pathname.startsWith('/staff/dashboard');
  const pradhan = isPradhan(me);

  // Phones: up to four main items, then "more" with everything.
  const bottom = useMemo(() => {
    if (pradhan) return ['/staff/dashboard', '/staff/complaints', '/staff/box', '/staff/members'].map((to) => items.find((i) => i.to === to)!);
    return items.filter((i) => !i.group).slice(0, 3);
  }, [items, pradhan]);

  async function signOut() {
    await logout();
    navigate('/staff/login', { replace: true });
  }

  const badge = pradhan
    ? <span className="tag gold">{L('प्रधान · पूर्ण अधिकार', 'Pradhan · full access')}</span>
    : me.role === 'ward'
      ? <span className="tag blue-tag">{roleText(me, L)}</span>
      : <span className="tag">{L('स्टाफ · सीमित अनुमति', 'Staff · limited access')}</span>;

  let lastGroup: string | undefined;
  const nav = items.map((i) => {
    const head = i.group && i.group !== lastGroup ? <div className="navlabel">{i.group}</div> : null;
    lastGroup = i.group;
    return (
      <div key={i.to} style={{ display: 'contents' }}>
        {head}
        <NavLink to={i.to} className={isOn(i.to) ? 'on' : ''} onClick={() => setMore(false)}>
          {i.icon}{i.label}
          {i.count ? <span className="count">{i.count}</span> : null}
          {i.open ? <span className="count open">{L('खुली', 'open')}</span> : null}
        </NavLink>
      </div>
    );
  });

  return (
    <>
      <div className="admin-shell">
        <aside className="sidebar">
          <Link className="brand" to="/" title={L('ऐप पर जाएं', 'Go to the app')}>
            <div className="logo">अ</div>
            <div><div className="brand-name">{L('ई-पंचायत अचरोल', 'e-Panchayat Achrol')}</div><div className="brand-sub">{L('स्टाफ पैनल', 'Staff panel')}</div></div>
          </Link>
          <nav>
            {nav}
            {!pradhan && (
              <>
                <div className="navlabel">{L('आपकी अनुमतियां', 'Your permissions')}</div>
                <div className="perm-note">{permText(me, L)}</div>
              </>
            )}
          </nav>
          <div className="me">
            <Avatar name={me.name} seed={me.uid} size={38} />
            <div style={{ minWidth: 0 }}>
              <div className="semi small" style={{ color: '#fff' }}>{me.name}</div>
              <div className="xs" style={{ color: '#9fbfae' }}>{lang === 'en' && me.designation.en ? me.designation.en : me.designation.hi}</div>
            </div>
            <button style={{ marginLeft: 'auto' }} onClick={signOut} aria-label={L('लॉग आउट', 'Log out')} title={L('लॉग आउट', 'Log out')}><LogOut /></button>
          </div>
        </aside>

        <div className="admin-col">
          <header className="admin-top">
            <div className="in">
              {showBack
                ? <button className="icon-btn only-m" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/staff'))} aria-label={L('वापस', 'Back')}><ArrowLeft /></button>
                : <div className="brand only-m"><div className="logo" style={{ width: 36, height: 36, fontSize: 19 }}>अ</div></div>}
              <div className="admin-title" style={{ minWidth: 0 }}><h1 style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</h1></div>
              <span className="hide-m">{badge}</span>
              <div style={{ flex: 1 }} />
              <div className="lang" role="group" aria-label="भाषा / Language">
                <button className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')} aria-pressed={lang === 'hi'}>हिं</button>
                <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
              </div>
              {/* back to the public app (the session stays; "Staff panel" there brings you back) */}
              <Link to="/" className="btn btn-outline btn-sm hide-m" data-public-app><House />{L('ग्रामवासी ऐप', 'Villager app')}</Link>
              <Link to="/" className="icon-btn only-m" aria-label={L('ग्रामवासी ऐप', 'Villager app')} data-public-app><House /></Link>
              <Link to="/staff/profile" className="hide-m" aria-label={L('मेरी प्रोफ़ाइल', 'My profile')}><Avatar name={me.name} seed={me.uid} size={40} /></Link>
            </div>
          </header>
          <main className="admin-main"><Outlet /></main>
        </div>
      </div>

      <nav className="bottomnav" style={{ gridTemplateColumns: `repeat(${bottom.length + 1}, 1fr)` }} aria-label={L('मेनू', 'Menu')}>
        {bottom.map((i) => (
          <NavLink key={i.to} to={i.to} className={isOn(i.to) ? 'on' : ''}>
            <span className="ic">{i.icon}</span>{i.short ?? i.label}
          </NavLink>
        ))}
        <button className={more ? 'on' : ''} onClick={() => setMore(true)}>
          <span className="ic"><Menu /></span>{L('और', 'More')}
        </button>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} label={L('मेनू', 'Menu')}>
        <div className="row" style={{ gap: 12, marginBottom: 12 }}>
          <Avatar name={me.name} seed={me.uid} size={44} />
          <div><div className="bold">{me.name}</div><div className="xs muted">{roleText(me, L)}</div></div>
        </div>
        <div className="more-menu">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} className={isOn(i.to) ? 'on' : ''} onClick={() => setMore(false)}>
              {i.icon}{i.label}
              {i.count ? <span className="badge st-new" style={{ marginLeft: 'auto' }}>{i.count}</span> : null}
            </NavLink>
          ))}
          <Link to="/" onClick={() => setMore(false)}><ArrowLeft />{L('ग्रामवासी ऐप पर जाएं', 'Go to the villager app')}</Link>
          <button onClick={() => { setMore(false); void signOut(); }} style={{ color: 'var(--terracotta-600)' }}><LogOut />{L('लॉग आउट', 'Log out')}</button>
        </div>
      </Sheet>
    </>
  );
}

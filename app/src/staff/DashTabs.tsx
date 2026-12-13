// Dashboard hub tabs (design/prototype/admin-dashboard.html .dtabs). Each tab shows only for
// members who may open it; with a single tab there is no bar.
import { NavLink } from 'react-router';
import { Hammer, House, Inbox, LayoutGrid, SearchCheck } from 'lucide-react';
import { canComplaintDash, canSummary, canVillageDash, canWorksDash, useMe } from './auth';
import { useL } from './l';

export default function DashTabs() {
  const L = useL();
  const me = useMe();
  const tabs = [
    canSummary(me) && { to: '/staff/dashboard', icon: <LayoutGrid />, label: L('सारांश', 'Summary') },
    canComplaintDash(me) && { to: '/staff/dashboard/complaints', icon: <Inbox />, label: L('शिकायतें', 'Complaints') },
    canWorksDash(me) && { to: '/staff/dashboard/works', icon: <Hammer />, label: L('कार्य व बजट', 'Works & budget') },
    canVillageDash(me) && { to: '/staff/dashboard/village', icon: <House />, label: L('गांव व परिवार', 'Village & families') },
    canVillageDash(me) && { to: '/staff/dashboard/gaps', icon: <SearchCheck />, label: L('योजना गैप', 'Scheme gaps') },
  ].filter(Boolean) as { to: string; icon: React.ReactNode; label: string }[];
  if (tabs.length < 2) return null;
  return (
    <nav className="dtabs no-print" aria-label={L('डैशबोर्ड', 'Dashboards')}>
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => (isActive ? 'on' : undefined)}>{t.icon}{t.label}</NavLink>
      ))}
    </nav>
  );
}

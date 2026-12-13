// Dashboard hub tabs (design/prototype/admin-dashboard.html .dtabs). Each tab shows only for
// members who may open it; with a single tab there is no bar.
import { NavLink } from 'react-router';
import { House, LayoutGrid, SearchCheck } from 'lucide-react';
import { can, isPradhan, useMe } from './auth';
import { useL } from './l';
import type { Member } from './types';

export const canSummary = (m: Member) => isPradhan(m) || can(m, 'complaints.assign');

export default function DashTabs() {
  const L = useL();
  const me = useMe();
  const tabs = [
    canSummary(me) && { to: '/staff/dashboard', icon: <LayoutGrid />, label: L('सारांश', 'Summary') },
    can(me, 'families.manage') && { to: '/staff/dashboard/village', icon: <House />, label: L('गांव व परिवार', 'Village & families') },
    can(me, 'families.manage') && { to: '/staff/dashboard/gaps', icon: <SearchCheck />, label: L('योजना गैप', 'Scheme gaps') },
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

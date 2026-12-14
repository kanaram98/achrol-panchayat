import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import Layout from './components/Layout';
import Home from './pages/Home';

// Home ships in the main bundle; every other page is its own chunk, fetched on first visit
// (the service worker precaches all chunks in the background, so they still work offline).
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    HydrateFallback: () => null,
    children: [
      { path: '/', element: <Home /> },
      { path: '/notices', lazy: page(() => import('./pages/Notices')) },
      { path: '/notices/:id', lazy: page(() => import('./pages/NoticeDetail')) },
      { path: '/schemes', lazy: page(() => import('./pages/Schemes')) },
      { path: '/schemes/:id', lazy: page(() => import('./pages/SchemeDetail')) },
      { path: '/complaint', lazy: page(() => import('./pages/Complaint')) },
      { path: '/complaint/code', lazy: page(() => import('./pages/ComplaintCode')) },
      { path: '/complaint/form', lazy: page(() => import('./pages/ComplaintForm')) },
      { path: '/complaint/done/:number', lazy: page(() => import('./pages/ComplaintDone')) },
      { path: '/complaint/filed', lazy: page(() => import('./pages/ComplaintFiled')) },
      { path: '/complaint/status', lazy: page(() => import('./pages/ComplaintStatus')) },
      { path: '/contacts', lazy: page(() => import('./pages/Contacts')) },
      { path: '/team', lazy: page(() => import('./pages/Team')) },
      { path: '/works', lazy: page(() => import('./pages/Works')) },
      { path: '/works/:id', lazy: page(() => import('./pages/WorkDetail')) },
      { path: '/budget', lazy: page(() => import('./pages/Budget')) },
      { path: '/gallery', lazy: page(() => import('./pages/Gallery')) },
      { path: '/about', lazy: page(() => import('./pages/About')) },
      { path: '/polls', lazy: page(() => import('./pages/Polls')) },
      { path: '/services', lazy: page(() => import('./pages/Services')) },
      { path: '/more', lazy: page(() => import('./pages/More')) },
      { path: '*', lazy: page(() => import('./pages/NotFound')) },
    ],
  },
  {
    // Staff panel: its own chunk, layout and sign-in state (villagers never load it).
    path: '/staff',
    lazy: page(() => import('./staff/Root')),
    HydrateFallback: () => null,
    children: [
      { path: 'login', lazy: page(() => import('./staff/pages/Login')) },
      {
        lazy: page(() => import('./staff/Shell')),
        children: [
          { index: true, lazy: page(() => import('./staff/pages/Index')) },
          { path: 'dashboard', lazy: page(() => import('./staff/pages/Dashboard')) },
          { path: 'dashboard/village', lazy: page(() => import('./staff/pages/DashVillage')) },
          { path: 'dashboard/gaps', lazy: page(() => import('./staff/pages/DashGaps')) },
          { path: 'dashboard/complaints', lazy: page(() => import('./staff/pages/DashComplaints')) },
          { path: 'dashboard/works', lazy: page(() => import('./staff/pages/DashWorks')) },
          { path: 'complaints', lazy: page(() => import('./staff/pages/Complaints')) },
          { path: 'complaints/:number', lazy: page(() => import('./staff/pages/ComplaintDetail')) },
          { path: 'mine', lazy: page(() => import('./staff/pages/Mine')) },
          { path: 'box', lazy: page(() => import('./staff/pages/Box')) },
          { path: 'notices', lazy: page(() => import('./staff/pages/Notices')) },
          { path: 'notices/new', lazy: page(() => import('./staff/pages/NoticeEdit')) },
          { path: 'notices/:id', lazy: page(() => import('./staff/pages/NoticeEdit')) },
          { path: 'members', lazy: page(() => import('./staff/pages/Members')) },
          { path: 'members/new', lazy: page(() => import('./staff/pages/MemberEdit')) },
          { path: 'members/:uid', lazy: page(() => import('./staff/pages/MemberEdit')) },
          { path: 'profile', lazy: page(() => import('./staff/pages/Profile')) },
          { path: 'content', lazy: page(() => import('./staff/pages/Content')) },
          { path: 'polls', lazy: page(() => import('./staff/pages/StaffPolls')) },
          { path: 'report', lazy: page(() => import('./staff/pages/Report')) },
          { path: 'activity', lazy: page(() => import('./staff/pages/Activity')) },
          { path: 'wards', lazy: page(() => import('./staff/pages/Wards')) },
          { path: 'wards/:n', lazy: page(() => import('./staff/pages/WardDetail')) },
          { path: 'families', lazy: page(() => import('./staff/pages/Families')) },
          { path: 'families/new', lazy: page(() => import('./staff/pages/FamilyEdit')) },
          { path: 'families/:id', lazy: page(() => import('./staff/pages/Family')) },
          { path: 'families/:id/edit', lazy: page(() => import('./staff/pages/FamilyEdit')) },
          { path: 'works', lazy: page(() => import('./staff/pages/WorksAdmin')) },
          { path: 'works/new', lazy: page(() => import('./staff/pages/WorkEdit')) },
          { path: 'works/:id', lazy: page(() => import('./staff/pages/WorkAdmin')) },
          { path: 'works/:id/edit', lazy: page(() => import('./staff/pages/WorkEdit')) },
          { path: 'budget', lazy: page(() => import('./staff/pages/BudgetAdmin')) },
          { path: 'content/:section', lazy: page(() => import('./staff/pages/ContentEdit')) },
          { path: 'content/:section/new', lazy: page(() => import('./staff/pages/ContentEdit')) },
          { path: 'content/:section/:id', lazy: page(() => import('./staff/pages/ContentEdit')) },
          { path: '*', lazy: page(() => import('./pages/NotFound')) },
        ],
      },
    ],
  },
];

// Members and permissions, Pradhan only (design/prototype/admin-users.html).
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Crown, Lock, UserPlus } from 'lucide-react';
import { usePageTitle } from '../../lib/hooks';
import { phoneDisplay } from '../../lib/format';
import { isPradhan, useMe } from '../auth';
import { useAssignedOpenCounts, useMembers } from '../data';
import { useL, type LFn } from '../l';
import { PERMS, type Member, type Perm } from '../types';
import { Avatar, Loading, NoPermission, useAgo } from '../ui';

export function permName(p: Perm, L: LFn): string {
  return {
    'notices.post': L('सूचना पोस्ट', 'Post notices'),
    'box.control': L('शिकायत पेटी', 'Complaint box'),
    'complaints.assign': L('शिकायत सौंपना', 'Assign complaints'),
    'content.edit': L('सामग्री संपादन', 'Edit content'),
    'polls.manage': L('मतदान', 'Polls'),
    'reports.view': L('रिपोर्ट', 'Reports'),
    'families.manage': L('परिवार रजिस्टर', 'Family register'),
    'works.manage': L('विकास कार्य', 'Development works'),
    'budget.manage': L('बजट', 'Budget'),
  }[p];
}

export default function Members() {
  const L = useL();
  usePageTitle(L('सदस्य व अनुमतियां', 'Members & permissions'));
  const me = useMe();
  if (!isPradhan(me)) return <NoPermission />;
  return <List />;
}

function List() {
  const L = useL();
  const members = useMembers();
  const open = useAssignedOpenCounts();
  const ago = useAgo();
  if (members.loading && !members.data.length) return <Loading />;

  const active = members.data.filter((m) => m.active);
  const pradhan = active.filter((m) => m.role === 'pradhan');
  const staff = active.filter((m) => m.role === 'staff');
  const ward = active.filter((m) => m.role === 'ward');
  const inactive = members.data.filter((m) => !m.active);

  const row = (m: Member) => (
    <Link key={m.uid} className="li mem tap" to={`/staff/members/${m.uid}`}>
      {m.role === 'ward' && m.ward
        ? <span className="tag" style={{ width: 64, justifyContent: 'center', flex: 'none' }}>{L(`वार्ड ${m.ward}`, `Ward ${m.ward}`)}</span>
        : <Avatar name={m.name} seed={m.uid} size={44} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="title">{m.name} <span className="xs muted">· {m.role === 'ward' ? phoneDisplay(m.phone) : m.designation?.hi || phoneDisplay(m.phone)}</span></div>
        <div className="perms">
          {m.role === 'pradhan' ? (
            <><span className="tag gold"><Crown />{L('सभी अधिकार', 'Full rights')}</span><span className="tag gold">{L('हटाना', 'Delete')}</span><span className="tag gold">{L('सदस्य व अनुमति', 'Members & permissions')}</span></>
          ) : (
            <>
              {m.role === 'ward' && <span className="tag blue">{L('नाम वाली शिकायतें देखना', 'See named complaints')}</span>}
              {PERMS.filter((p) => m.perms?.[p]).map((p) => <span key={p} className="tag">{permName(p, L)}</span>)}
              {m.role !== 'ward' && !PERMS.some((p) => m.perms?.[p]) && <span className="tag grey">{L('अभी कोई अनुमति नहीं', 'No permissions yet')}</span>}
              {open.get(m.uid) ? <span className="tag gold">{L(`${open.get(m.uid)} खुली शिकायत`, `${open.get(m.uid)} open complaint(s)`)}</span> : null}
            </>
          )}
        </div>
        <div className="xs muted" style={{ marginTop: 4 }}>
          {m.lastLoginAt ? L(`आखिरी लॉगिन ${ago(m.lastLoginAt.toDate())}`, `Last login ${ago(m.lastLoginAt.toDate())}`) : L('अभी तक लॉगिन नहीं किया', 'Has not logged in yet')}
        </div>
      </div>
      {m.role === 'pradhan' ? <Lock style={{ color: 'var(--ink-3)', flex: 'none' }} /> : <ChevronRight className="chev" />}
    </Link>
  );

  return (
    <div className="two" style={{ ['--aside' as string]: '360px' }}>
      <div className="stack-l">
        <div className="row-between wrap" style={{ gap: 12 }}>
          <div className="alert info" style={{ flex: 1, minWidth: 260, padding: '10px 14px', margin: 0 }}>
            <div className="ico" style={{ width: 32, height: 32 }}><Crown /></div>
            <div className="small">{L('केवल प्रधान सदस्य जोड़ / हटा सकते हैं और अनुमति दे सकते हैं। हर बदलाव गतिविधि लॉग में दर्ज होता है।', 'Only the Pradhan can add or remove members and give permissions. Every change goes into the activity log.')}</div>
          </div>
          <Link className="btn btn-primary" to="/staff/members/new"><UserPlus />{L('सदस्य जोड़ें', 'Add member')}</Link>
        </div>
        <Group title={L('प्रधान', 'Pradhan')}>{pradhan.map(row)}</Group>
        <Group title={L('स्टाफ', 'Staff')} count={staff.length}>{staff.length ? staff.map(row) : <div className="li subtle">{L('कोई स्टाफ नहीं', 'No staff')}</div>}</Group>
        <Group title={L('वार्ड पंच', 'Ward members')} count={ward.length}>{ward.length ? ward.map(row) : <div className="li subtle">{L('कोई वार्ड पंच नहीं', 'No ward members')}</div>}</Group>
        {inactive.length > 0 && <Group title={L('निष्क्रिय खाते', 'Inactive accounts')} count={inactive.length}>{inactive.map(row)}</Group>}
      </div>

      <aside className="stack-l">
        <section className="card">
          <div className="bold" style={{ marginBottom: 6 }}>{L('किसके पास कौन-सी अनुमति', 'Who has which permission')}</div>
          {PERMS.map((p) => {
            const who = active.filter((m) => m.role !== 'pradhan' && m.perms?.[p]);
            return (
              <div key={p} className="perm" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div className="small semi">{permName(p, L)}</div>
                  <div className="xs muted">{who.length ? who.map((m) => m.name).join(', ') : L('केवल प्रधान', 'Pradhan only')}</div>
                </div>
              </div>
            );
          })}
          <p className="xs muted" style={{ marginTop: 8 }}>
            {L('बिना अनुमति के भी हर सदस्य नाम वाली सभी शिकायतें देख सकता है, अपनी सौंपी गई शिकायत अपडेट कर सकता है और अपनी प्रोफ़ाइल बदल सकता है।', 'Without any permission every member can see all named complaints, update complaints given to them and change their own profile.')}
          </p>
        </section>
        <section className="card">
          <div className="bold small" style={{ marginBottom: 2, color: 'var(--ink-3)' }}>{L('केवल प्रधान — किसी को नहीं दी जा सकती', 'Pradhan only — cannot be given to anyone')}</div>
          {[L('कुछ भी हटाना', 'Deleting anything'), L('सदस्य जोड़ना / हटाना', 'Adding / removing members'), L('अनुमति देना / वापस लेना', 'Giving / taking back permissions'), L('गुप्त शिकायतें देखना', 'Seeing anonymous complaints')].map((x) => (
            <div key={x} className="perm lock-row"><div style={{ flex: 1 }} className="small semi">{x}</div><Lock style={{ width: 18, color: 'var(--ink-3)' }} /></div>
          ))}
        </section>
      </aside>
    </div>
  );
}

function Group({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section>
      <div className="section-title"><h2 style={{ fontSize: 17 }}>{title}</h2>{count != null && <span className="subtle">{count}</span>}</div>
      <div className="list">{children}</div>
    </section>
  );
}

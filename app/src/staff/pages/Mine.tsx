// Complaints assigned to this member (design/prototype/admin-ward.html). Open ones first;
// tapping one opens it, where the member adds notes or marks it resolved.
import { Link } from 'react-router';
import { ChevronRight, ClipboardList, Eye } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { relDay } from '../../lib/format';
import { categoryIcon } from '../../components/complaint';
import { useMe } from '../auth';
import { useAssigned, useComplaints } from '../data';
import { useL } from '../l';
import { Loading, StatusBadge, UrgentTag } from '../ui';
import type { Complaint } from '../types';

export default function Mine() {
  const L = useL();
  const { t, lang } = useLang();
  usePageTitle(L('मुझे सौंपी गईं', 'Assigned to me'));
  const me = useMe();
  const assigned = useAssigned(me.uid);
  const all = useComplaints(me, 20);
  if (assigned.loading && !assigned.data.length) return <Loading />;

  const open = assigned.data.filter((c) => c.status === 'assigned' || c.status === 'in_progress')
    .sort((a, b) => Number(b.priority === 'urgent') - Number(a.priority === 'urgent'));
  const done = assigned.data.filter((c) => c.status === 'resolved' || c.status === 'rejected');
  const fresh = open.filter((c) => c.status === 'assigned').length;
  const others = all.data.filter((c) => c.assigneeUid !== me.uid).slice(0, 8);
  const firstName = me.name.split(' ')[0];

  const card = (c: Complaint, faded = false) => (
    <Link key={c.id} className="card" to={`/staff/complaints/${c.number}`} style={{ display: 'block', color: 'inherit', opacity: faded ? 0.8 : 1 }}>
      <div className="row-between"><span className="semi small">{c.number}</span><StatusBadge status={c.status} /></div>
      <div className="row" style={{ marginTop: 8, alignItems: 'flex-start' }}>
        <span className="ico sm">{categoryIcon(c.category)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="semi" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>
          <div className="subtle">{L(`वार्ड ${c.ward}`, `Ward ${c.ward}`)}{c.landmark ? ` · ${c.landmark}` : ''}{c.complainant ? ` · ${c.complainant.name}` : ''}</div>
          <div className="xs muted" style={{ marginTop: 2 }}>{L('सौंपी', 'Assigned')} {relDay(c.assignedAt, lang, t, true)}</div>
        </div>
        {c.priority === 'urgent' && <UrgentTag />}
      </div>
    </Link>
  );

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <div className="bold" style={{ fontSize: 20 }}>{L(`नमस्ते, ${firstName} जी 🙏`, `Namaste, ${firstName} ji 🙏`)}</div>
        <div className="subtle">
          {open.length
            ? L(`आपके पास ${open.length} खुली शिकायतें हैं${fresh ? ` · ${fresh} नई` : ''}`, `You have ${open.length} open complaints${fresh ? ` · ${fresh} new` : ''}`)
            : L('अभी आपके पास कोई खुली शिकायत नहीं है।', 'You have no open complaints right now.')}
        </div>
      </div>

      <div className="two" style={{ ['--aside' as string]: '380px' }}>
        <div className="stack-l">
          {open.length > 0 ? <div className="grid" style={{ gap: 12 }}>{open.map((c) => card(c))}</div> : (
            <div className="card" style={{ textAlign: 'center', padding: 28 }}>
              <span className="ico lg" style={{ margin: '0 auto' }}><ClipboardList /></span>
              <p className="subtle" style={{ marginTop: 10 }}>{L('कोई शिकायत सौंपी जाने पर यहां दिखेगी और आपको नोटिफिकेशन आएगा।', 'Complaints assigned to you appear here, and you get a notification.')}</p>
            </div>
          )}
          {done.length > 0 && (
            <section>
              <div className="section-title"><h2 style={{ fontSize: 17 }}>{L('पूरी हुईं', 'Finished')}</h2></div>
              <div className="grid" style={{ gap: 12 }}>{done.slice(0, 10).map((c) => card(c, true))}</div>
            </section>
          )}
        </div>

        <aside>
          <div className="section-title">
            <h2 style={{ fontSize: 17 }}>{L('बाकी शिकायतें', 'Other complaints')}</h2>
            <span className="tag" style={{ background: 'var(--line-2)', color: 'var(--ink-2)' }}><Eye />{L('केवल देखें', 'View only')}</span>
          </div>
          <div className="list">
            {others.map((c) => (
              <Link key={c.id} className="li" to={`/staff/complaints/${c.number}`}>
                <span className="ico sm">{categoryIcon(c.category)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="title small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>
                  <div className="meta"><span>{c.number.slice(-4)}</span><span>{L(`वार्ड ${c.ward}`, `Ward ${c.ward}`)}</span>{c.assigneeName && <span>{c.assigneeName}</span>}</div>
                </div>
                <ChevronRight className="chev" />
              </Link>
            ))}
            {!others.length && <div className="li subtle">{L('कोई और शिकायत नहीं।', 'No other complaints.')}</div>}
          </div>
          <Link className="btn btn-outline btn-sm btn-block" style={{ marginTop: 10 }} to="/staff/complaints">{L('सभी शिकायतें देखें', 'See all complaints')}</Link>
        </aside>
      </div>
    </>
  );
}

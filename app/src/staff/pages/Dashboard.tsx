// Dashboard summary (design/prototype/admin-dashboard.html): only the numbers and charts of the
// other dashboards, one section for each the member may open, each linking to the full one.
import { Link } from 'react-router';
import { FileDown, Hammer, House, Inbox, Plus } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { useBox } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { currentFY, longDate } from '../../lib/format';
import { can, canComplaintDash, canSummary, canVillageDash, canWorksDash, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import DashTabs from '../DashTabs';
import { HBars, SectionHead } from '../charts';
import { useComplaintDash } from '../dashComplaints';
import { useWorksDash } from '../dashWorks';
import { gapOf, gapText, GAP_ORDER } from '../family';
import { ComplaintMonths, ComplaintTiles, ComplaintTypes } from './DashComplaints';
import { MoneyKinds, MoneyMonths, MoneyTiles } from './DashWorks';
import { RationCard, useVillageSummary, VillageTiles } from './DashVillage';

export default function Dashboard() {
  const L = useL();
  const { lang } = useLang();
  usePageTitle(L('डैशबोर्ड', 'Dashboard'));
  const me = useMe();
  const box = useBox().data;
  if (!canSummary(me)) return <NoPermission />;
  const firstName = me.name.split(' ')[0];

  return (
    <>
      <DashTabs />
      <div className="row-between wrap" style={{ marginBottom: 16, gap: 12 }}>
        <div>
          <div className="bold" style={{ fontSize: 20 }}>{L(`नमस्ते, ${firstName} जी 🙏`, `Namaste, ${firstName} ji 🙏`)}</div>
          <div className="subtle">
            {longDate(new Date(), lang, true)} · {box?.isOpen ? L('शिकायत पेटी खुली है', 'complaint box is open') : L('शिकायत पेटी बंद है', 'complaint box is closed')}
          </div>
        </div>
        <div className="row" style={{ gap: 10 }}>
          {can(me, 'reports.view') && <Link className="btn btn-outline btn-sm" to="/staff/report"><FileDown />{L('ग्राम सभा रिपोर्ट', 'Gram Sabha report')}</Link>}
          {can(me, 'notices.post') && <Link className="btn btn-primary btn-sm" to="/staff/notices/new"><Plus />{L('नई सूचना', 'New notice')}</Link>}
        </div>
      </div>

      {canComplaintDash(me) && <ComplaintsPart />}
      {canWorksDash(me) && <WorksPart />}
      {canVillageDash(me) && <VillagePart />}
    </>
  );
}

function ComplaintsPart() {
  const L = useL();
  const d = useComplaintDash('month');
  return (
    <section id="sum-complaints" style={{ marginBottom: 28 }}>
      <SectionHead icon={<Inbox />} title={L('शिकायतें · इस माह', 'Complaints · this month')} to="/staff/dashboard/complaints" more={L('पूरा डैशबोर्ड', 'Full dashboard')} />
      {d.error ? <div className="card subtle">{L('आंकड़े नहीं आ सके', 'Could not load the figures')}</div>
        : d.loading && !d.received ? <Loading /> : (
          <>
            <ComplaintTiles d={d} p="month" />
            <div className="dash2"><ComplaintMonths d={d} /><ComplaintTypes d={d} /></div>
          </>
        )}
    </section>
  );
}

function WorksPart() {
  const L = useL();
  const me = useMe();
  const fy = currentFY();
  const other = can(me, 'budget.manage');
  const d = useWorksDash(fy, other);
  return (
    <section id="sum-works" style={{ marginBottom: 28 }}>
      <SectionHead icon={<Hammer />} title={L(`कार्य व बजट · ${fy}`, `Works & budget · ${fy}`)} to="/staff/dashboard/works" more={L('पूरा डैशबोर्ड', 'Full dashboard')} />
      {d.loading ? <Loading /> : (
        <>
          <MoneyTiles d={d} fy={fy} />
          <div className="dash2"><MoneyMonths d={d} fy={fy} other={other} /><MoneyKinds d={d} /></div>
        </>
      )}
    </section>
  );
}

function VillagePart() {
  const L = useL();
  const v = useVillageSummary();
  const gaps = GAP_ORDER.map((k) => ({ k, n: gapOf(v.total, k) })).filter((g) => g.n > 0).sort((a, b) => b.n - a.n);
  return (
    <section id="sum-village" style={{ marginBottom: 28 }}>
      <SectionHead icon={<House />} title={L('गांव व परिवार', 'Village & families')} to="/staff/dashboard/village" more={L('पूरा डैशबोर्ड', 'Full dashboard')} />
      {v.loading ? <Loading /> : (
        <>
          <VillageTiles v={v} />
          <div className="vd2">
            <RationCard v={v} />
            <div className="card" id="sum-gaps">
              <div className="row-between" style={{ marginBottom: 12 }}>
                <div className="bold">{L('योजना गैप', 'Scheme gaps')}</div>
                <Link className="small semi" style={{ color: 'var(--green-700)' }} to="/staff/dashboard/gaps">{L('सूची देखें →', 'See the lists →')}</Link>
              </div>
              <HBars lw={170} rows={gaps.map((g) => ({ key: g.k, label: gapText(g.k, L), value: g.n, to: `/staff/dashboard/gaps?gap=${g.k}` }))}
                empty={L('कोई गैप नहीं।', 'No gaps.')} />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

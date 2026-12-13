// All notices, drafts included, for members who may post them.
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Paperclip, Pin, Plus, Volume2 } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { isFuture, relDay, wardsLabel } from '../../lib/format';
import { NoticeTag, noticeMeta } from '../../components/ui';
import { can, useMe } from '../auth';
import { useMembers, useStaffNotices } from '../data';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';

type Filter = 'all' | 'published' | 'draft' | 'mine';

export default function Notices() {
  const L = useL();
  usePageTitle(L('सूचनाएं', 'Notices'));
  const me = useMe();
  if (!can(me, 'notices.post')) return <NoPermission />;
  return <List uid={me.uid} />;
}

function List({ uid }: { uid: string }) {
  const L = useL();
  const { t, tr, lang } = useLang();
  const notices = useStaffNotices();
  const members = useMembers();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('show') as Filter) || 'all';
  const names = useMemo(() => new Map(members.data.map((m) => [m.uid, m.name])), [members.data]);

  const counts = {
    all: notices.data.length,
    published: notices.data.filter((n) => n.status === 'published').length,
    draft: notices.data.filter((n) => n.status === 'draft').length,
    mine: notices.data.filter((n) => n.createdBy === uid).length,
  };
  const shown = notices.data.filter((n) =>
    filter === 'published' ? n.status === 'published' : filter === 'draft' ? n.status === 'draft' : filter === 'mine' ? n.createdBy === uid : true);
  const chip = (f: Filter, label: string) => (
    <button type="button" className={`chip${filter === f ? ' on' : ''}`} onClick={() => setParams(f === 'all' ? {} : { show: f }, { replace: true })}>
      {label} <span className="xs" style={{ opacity: 0.7 }}>{counts[f]}</span>
    </button>
  );

  return (
    <div className="stack-l">
      <div className="row-between wrap" style={{ gap: 12 }}>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {chip('all', L('सभी', 'All'))}
          {chip('published', L('प्रकाशित', 'Published'))}
          {chip('draft', L('ड्राफ्ट', 'Drafts'))}
          {chip('mine', L('मेरी', 'Mine'))}
        </div>
        <Link className="btn btn-primary" to="/staff/notices/new"><Plus />{L('नई सूचना', 'New notice')}</Link>
      </div>

      {notices.loading && !notices.data.length ? <Loading /> : shown.length ? (
        <div className="card list" style={{ padding: 0 }}>
          {shown.map((n) => {
            const meta = noticeMeta[n.category];
            const when = n.status === 'published' ? n.publishedAt : n.updatedAt ?? n.createdAt;
            const expired = n.expiresAt && !isFuture(n.expiresAt);
            return (
              <Link key={n.id} className="li" to={`/staff/notices/${n.id}`}>
                <span className={`ico sm ${meta.tone}`}>{meta.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="title">{tr(n.title)}</div>
                  <div className="meta">
                    {n.status === 'draft' ? <span className="tag grey">{L('ड्राफ्ट', 'Draft')}</span> : <span className="tag">{L('प्रकाशित', 'Published')}</span>}
                    <NoticeTag category={n.category} />
                    {n.wards.length > 0 && <span className="tag grey">{wardsLabel(n.wards, t)}</span>}
                    {n.pinned && <span className="tag red"><Pin />{L('ऊपर', 'Pinned')}</span>}
                    {expired && <span className="tag grey">{L('समय पूरा', 'Expired')}</span>}
                    {when && <span>{relDay(when, lang, t)}</span>}
                    <span>{names.get(n.createdBy ?? '') ?? (n.category === 'box' ? L('पेटी (अपने-आप)', 'Box (automatic)') : '—')}</span>
                    {n.audioPath && <Volume2 className="i-inline" aria-label={L('ऑडियो', 'Audio')} />}
                    {n.attachments.length > 0 && <span className="row" style={{ gap: 2 }}><Paperclip className="i-inline" />{n.attachments.length}</span>}
                  </div>
                </div>
                <ChevronRight className="chev" />
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="card subtle">{filter === 'draft' ? L('कोई ड्राफ्ट नहीं।', 'No drafts.') : L('कोई सूचना नहीं।', 'No notices.')}</div>
      )}
    </div>
  );
}

// Content hub (design/prototype/admin-content.html): one tab per section, a list, then "change" opens the form.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Info, Lock, Pencil, Plus, Search } from 'lucide-react';
import { collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useLang } from '../../lib/i18n';
import { useQueryData, useVillage } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { Icon } from '../../components/Icon';
import { can, useMe } from '../auth';
import { useMembers } from '../data';
import { useL } from '../l';
import { Loading, NoPermission, useAgo } from '../ui';
import { SECTIONS, sectionOf, type Rec, type Section } from '../content/schema';

export default function Content() {
  const L = useL();
  usePageTitle(L('सामग्री', 'Content'));
  const me = useMe();
  if (!can(me, 'content.edit')) return <NoPermission />;
  return <Hub />;
}

/** Every record of a collection section (content is small: tens of records). */
export function useSection(s: Section | undefined) {
  return useQueryData<Rec>(s && !s.single ? collection(db, s.col) : null, [s?.col]);
}

function Hub() {
  const L = useL();
  const { tr } = useLang();
  const ago = useAgo();
  const [params, setParams] = useSearchParams();
  const section = sectionOf(params.get('s') ?? '') ?? SECTIONS[0];
  const live = useSection(section);
  const village = useVillage();
  const members = useMembers();
  const names = useMemo(() => new Map(members.data.map((m) => [m.uid, m.name])), [members.data]);
  const [q, setQ] = useState('');
  const trAny = (v: unknown) => (v && typeof v === 'object' ? tr(v as { hi: string; en?: string }) : String(v ?? ''));

  const rows = useMemo(() => {
    const list = section.sort ? live.data.slice().sort(section.sort) : live.data;
    const needle = q.trim().toLowerCase();
    return needle ? list.filter((d) => `${section.title(d, trAny)} ${section.sub?.(d, trAny, L) ?? ''}`.toLowerCase().includes(needle)) : list;
  }, [live.data, section, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id: string) => { setQ(''); setParams({ s: id }, { replace: true }); };
  const stamp = (d: Rec) => {
    const at = d.updatedAt as { toDate?: () => Date } | undefined;
    const who = names.get(String(d.updatedBy ?? ''));
    return [at?.toDate ? ago(at.toDate()) : '', who].filter(Boolean).join(' · ');
  };

  return (
    <div className="stack-l">
      <div className="chips cf-tabs" role="tablist" aria-label={L('सामग्री के भाग', 'Content sections')}>
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={s.id === section.id} className={`chip${s.id === section.id ? ' on' : ''}`} onClick={() => pick(s.id)}>
            <Icon name={s.icon} />{L(s.label[0], s.label[1])}
          </button>
        ))}
      </div>

      {section.single ? (
        <div className="card card-l">
          <div className="row-between wrap" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 12 }}>
              <span className="ico"><Icon name={section.icon} /></span>
              <div>
                <div className="bold">{village.data ? trAny(village.data.name) : '…'}</div>
                <div className="subtle">{L('गांव की जानकारी, सुविधाएं और पंचायत कार्यालय का पता व समय', 'Village details, facilities, and the office address and hours')}</div>
              </div>
            </div>
            <Link className="btn btn-primary" to="/staff/content/village"><Pencil />{L('बदलें', 'Change')}</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="row-between wrap" style={{ gap: 12 }}>
            <div className="input with-ic" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}>
              <Search /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('खोजें', 'Search')} aria-label={L('खोजें', 'Search')} />
            </div>
            {section.addLabel && <Link className="btn btn-primary" to={`/staff/content/${section.id}/new`}><Plus />{L(section.addLabel[0], section.addLabel[1])}</Link>}
          </div>
          {section.note && <div className="alert info" style={{ margin: 0 }}><div className="ico"><Info /></div><div className="small">{L(section.note[0], section.note[1])}</div></div>}
          {live.loading && !live.data.length ? <Loading /> : rows.length ? (
            <div className="card list" style={{ padding: 0 }}>
              {rows.map((d) => {
                const ro = section.readOnly?.(d);
                const body = (
                  <>
                    <span className="ico sm"><Icon name={String(d.icon ?? section.icon)} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="title">{section.title(d, trAny) || <span className="muted">{L('(बिना नाम)', '(no name)')}</span>}</div>
                      <div className="meta">
                        {section.sub && <span>{section.sub(d, trAny, L)}</span>}
                        {stamp(d) && <span>{L('बदला', 'changed')} {stamp(d)}</span>}
                      </div>
                    </div>
                    {ro ? <Lock className="chev" /> : <ChevronRight className="chev" />}
                  </>
                );
                return ro
                  ? <div key={d.id} className="li" style={{ opacity: 0.75 }}>{body}</div>
                  : <Link key={d.id} className="li tap" to={`/staff/content/${section.id}/${d.id}`}>{body}</Link>;
              })}
            </div>
          ) : <div className="card subtle">{q ? L('कुछ नहीं मिला।', 'Nothing found.') : L('अभी कुछ नहीं जोड़ा गया।', 'Nothing added yet.')}</div>}
        </>
      )}
      <p className="xs muted"><Info className="i-inline" /> {L('बदलाव तुरंत ऐप में दिखते हैं और गतिविधि लॉग में दर्ज होते हैं। हटाना केवल प्रधान कर सकते हैं।', 'Changes show in the app at once and go into the activity log. Only the Pradhan can delete.')}</p>
    </div>
  );
}

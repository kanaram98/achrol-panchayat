// Activity log (design/prototype/admin-activity.html): every change anyone made, newest first,
// grouped by day. Pradhan only; written only by Cloud Functions, so nobody can edit or remove it.
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Archive, Bot, CircleUserRound, Download, Eye, EyeOff, Files, Hammer, House, Inbox, Lock, Megaphone, MessageSquareWarning, ShieldCheck, Users, Vote,
} from 'lucide-react';
import { collection, limit, orderBy, query, Timestamp, where, type QueryConstraint } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useLang } from '../../lib/i18n';
import { useQueryData } from '../../lib/data';
import { usePageTitle } from '../../lib/hooks';
import { downloadCsv } from '../../lib/share';
import { isPradhan, useMe } from '../auth';
import { useMembers } from '../data';
import { useL } from '../l';
import { Avatar, Loading, NoPermission } from '../ui';
import { dateInput } from '../util';
import { permName } from './Members';
import { PERMS, type Activity as Act } from '../types';

const PAGE = 50;
const DAY = 86_400_000;
const CONTENT = ['schemes', 'contacts', 'team', 'gallery', 'services', 'links', 'polls'];
type Kind = 'all' | 'complaint' | 'content' | 'notice' | 'box' | 'member' | 'family' | 'money';
const TYPES: Record<Exclude<Kind, 'all'>, string[]> = {
  complaint: ['complaint'], content: CONTENT, notice: ['notice'], box: ['box'], member: ['member'], family: ['family', 'wards'],
  // 'works' and 'budgets' are older entries from when the content page edited them.
  money: ['work', 'budget', 'works', 'budgets'],
};
const NOBODY = '__villager';   // villager and system entries have no uid
const COMPLAINT_NO = /(ACH-\d{4}-\d{4,6})/;

const hhmm = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function Activity() {
  const L = useL();
  usePageTitle(L('गतिविधि लॉग', 'Activity log'));
  const me = useMe();
  if (!isPradhan(me)) return <NoPermission />;
  return <Log />;
}

function Log() {
  const L = useL();
  const { lang } = useLang();
  const members = useMembers().data;
  const [kind, setKind] = useState<Kind>('all');
  const [who, setWho] = useState('');
  const [days, setDays] = useState(30);
  const [max, setMax] = useState(PAGE);

  // Filters go into the query (indexes in firestore.indexes.json), so "load older" pages stay true to them.
  const since = days ? Timestamp.fromMillis(new Date(new Date().setHours(0, 0, 0, 0)).getTime() - (days - 1) * DAY) : null;
  const sinceKey = since?.toMillis() ?? 0;
  const live = useQueryData<Act>(useMemo(() => {
    const c: QueryConstraint[] = [];
    if (who) c.push(where('actor.uid', '==', who === NOBODY ? null : who));
    if (kind !== 'all') c.push(TYPES[kind].length === 1 ? where('target.type', '==', TYPES[kind][0]) : where('target.type', 'in', TYPES[kind]));
    if (since) c.push(where('at', '>=', since));
    return query(collection(db, 'activity'), ...c, orderBy('at', 'desc'), limit(max));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, kind, sinceKey, max]), [who, kind, sinceKey, max]);
  const list = live.data;

  const chips: { k: Kind; icon?: ReactNode; label: string }[] = [
    { k: 'all', label: L('सभी', 'All') },
    { k: 'complaint', icon: <MessageSquareWarning />, label: L('शिकायतें', 'Complaints') },
    { k: 'content', icon: <Files />, label: L('सामग्री', 'Content') },
    { k: 'notice', icon: <Megaphone />, label: L('सूचना', 'Notices') },
    { k: 'box', icon: <Inbox />, label: L('पेटी', 'Box') },
    { k: 'member', icon: <Users />, label: L('सदस्य', 'Members') },
    { k: 'family', icon: <House />, label: L('परिवार रजिस्टर', 'Family register') },
    { k: 'money', icon: <Hammer />, label: L('कार्य व पैसा', 'Works & money') },
  ];
  const pick = (f: () => void) => { f(); setMax(PAGE); };

  // Day groups: "आज · शुक्रवार, 11 दिसंबर", "कल · 10 दिसंबर", "8 दिसंबर".
  const loc = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const dayLabel = (d: Date) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today.getTime()) / DAY);
    const dm = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) }).format(d);
    if (diff === 0) return `${L('आज', 'Today')} · ${new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(d)}, ${dm}`;
    if (diff === -1) return `${L('कल', 'Yesterday')} · ${dm}`;
    return dm;
  };

  const csv = () => downloadCsv(`activity-log-${dateInput(new Date())}.csv`, [
    [L('तारीख', 'Date'), L('समय', 'Time'), L('कौन', 'Who'), L('भूमिका', 'Role'), L('काम', 'Action'), L('किस पर', 'Target'), L('विवरण', 'Details')],
    ...list.map((a) => {
      const d = a.at?.toDate() ?? new Date();
      return [dateInput(d), hhmm(d), a.actor.name, a.actor.role, a.action, `${a.target.type}/${a.target.id}`, readable(a.summary, L)];
    }),
  ]);
  const csvBtn = (cls: string) => <button className={`btn btn-outline ${cls}`} onClick={csv} disabled={!list.length} data-csv><Download />{L('CSV डाउनलोड', 'Download CSV')}</button>;

  let lastDay = '';
  return (
    <div className="al">
      <div className="stack">
        <div className="row-between wrap" style={{ gap: 10 }}>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {chips.map(({ k, icon, label }) => (
              <button key={k} className={`chip${kind === k ? ' on' : ''}`} data-kind={k} onClick={() => pick(() => setKind(k))}>{icon}{label}</button>
            ))}
          </div>
          {csvBtn('btn-sm hide-m')}
        </div>

        {live.loading && !list.length ? <Loading /> : list.length ? (
          <div className="list" id="al-list">
            {list.map((a) => {
              const d = a.at?.toDate() ?? new Date();
              const day = dayLabel(d);
              const head = day !== lastDay ? <div className="day-head">{day}</div> : null;
              lastDay = day;
              return <Fragment key={a.id}>{head}<Entry a={a} time={hhmm(d)} /></Fragment>;
            })}
          </div>
        ) : (
          <div className="card subtle" id="al-empty">{L('इन शर्तों पर कोई गतिविधि नहीं मिली।', 'No activity matches these filters.')}</div>
        )}
        {list.length >= max && (
          <button className="btn btn-outline btn-block" id="al-more" onClick={() => setMax((m) => m + PAGE)}>{L('और पुराना देखें', 'See older')}</button>
        )}
      </div>

      <aside className="stack-l al-side">
        <div className="card al-filter">
          <div className="bold" style={{ marginBottom: 10 }}>{L('छांटें', 'Filter')}</div>
          <label className="field"><span className="lbl">{L('सदस्य', 'Member')}</span>
            <select id="al-who" className="input" value={who} onChange={(e) => pick(() => setWho(e.target.value))}>
              <option value="">{L('सभी सदस्य', 'All members')}</option>
              {members.map((m) => <option key={m.uid} value={m.uid}>{m.name}{m.active ? '' : L(' (निष्क्रिय)', ' (inactive)')}</option>)}
              <option value={NOBODY}>{L('ग्रामवासी / सिस्टम', 'Villagers / system')}</option>
            </select>
          </label>
          <label className="field" style={{ marginBottom: 0 }}><span className="lbl">{L('तारीख', 'Date')}</span>
            <select id="al-days" className="input" value={days} onChange={(e) => pick(() => setDays(Number(e.target.value)))}>
              <option value={1}>{L('आज', 'Today')}</option>
              <option value={7}>{L('पिछले 7 दिन', 'Last 7 days')}</option>
              <option value={30}>{L('पिछले 30 दिन', 'Last 30 days')}</option>
              <option value={90}>{L('पिछले 3 महीने', 'Last 3 months')}</option>
              <option value={365}>{L('पिछला 1 साल', 'Last year')}</option>
              <option value={0}>{L('शुरू से', 'Everything')}</option>
            </select>
          </label>
          <div className="only-m" style={{ marginTop: 14 }}>{csvBtn('btn-block')}</div>
        </div>
        <div className="card al-info" style={{ background: 'var(--green-50)', borderColor: 'var(--green-200)' }}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}><ShieldCheck style={{ color: 'var(--green-700)' }} /><span className="bold">{L('यह लॉग कोई नहीं बदल सकता', 'Nobody can change this log')}</span></div>
          <ul className="checklist small">
            <li><Eye /><span>{L('केवल प्रधान देख सकते हैं', 'Only the Pradhan can see it')}</span></li>
            <li><Lock /><span>{L('प्रधान भी कुछ हटा या बदल नहीं सकते', 'Even the Pradhan cannot delete or change anything')}</span></li>
            <li><EyeOff /><span>{L('गुप्त शिकायत का नाम या नंबर यहां कभी नहीं आता', 'An anonymous complainant’s name or number never appears here')}</span></li>
            <li><Archive /><span>{L('2 साल तक रखा जाता है', 'Kept for 2 years')}</span></li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

/** Server summaries name permissions by key ("notices.post"); show their names instead. */
function readable(s: string, L: (hi: string, en: string) => string): string {
  return PERMS.reduce((t, p) => t.split(p).join(permName(p, L)), s);
}

function Entry({ a, time }: { a: Act; time: string }) {
  const L = useL();
  const text = readable(a.summary, L);
  const cut = text.indexOf(' — ');
  const main = cut > 0 ? text.slice(0, cut) : text;
  const detail = cut > 0 ? text.slice(cut + 3) : '';
  const own = a.target.type === 'team' && main.startsWith('अपनी टीम प्रोफ़ाइल');
  const kind: [ReactNode, string] = own ? [<CircleUserRound />, L('प्रोफ़ाइल', 'Profile')]
    : a.action === 'complaint.file' ? [<Inbox />, L('शिकायत पेटी', 'Complaint box')]
      : a.target.type === 'complaint' ? [<MessageSquareWarning />, L('शिकायत', 'Complaint')]
        : a.target.type === 'notice' ? [<Megaphone />, L('सूचना', 'Notice')]
          : a.target.type === 'box' ? [<Inbox />, L('शिकायत पेटी', 'Complaint box')]
            : a.target.type === 'member' ? [<Users />, L('सदस्य', 'Member')]
            : a.target.type === 'family' || a.target.type === 'wards' ? [<House />, L('परिवार रजिस्टर', 'Family register')]
              : ['work', 'works'].includes(a.target.type) ? [<Hammer />, L('विकास कार्य', 'Work')]
              : ['budget', 'budgets'].includes(a.target.type) ? [<Hammer />, L('बजट', 'Budget')]
              : a.target.type === 'polls' ? [<Vote />, L('मतदान', 'Poll')]
                : [<Files />, L('सामग्री', 'Content')];
  const nobody = !a.actor.uid;
  return (
    <div className="act" data-action={a.action}>
      <span className="time">{time}</span>
      {nobody
        ? <span className="avatar" style={{ background: 'var(--line-2)', color: 'var(--ink-2)' }}>{a.actor.role === 'system' ? <Bot style={{ width: 16 }} /> : <Inbox style={{ width: 16 }} />}</span>
        : <Avatar name={a.actor.name} seed={a.actor.uid!} />}
      <div className="what">
        <b>{a.actor.name}</b> — {a.action === 'complaint.delete' ? main : linkNumbers(main)}
        {detail && <><br /><span className="chg">{detail}</span></>}
        <div className="xs"><span className="kind">{kind[0]}{kind[1]}</span></div>
      </div>
    </div>
  );
}

/** Complaint numbers open the complaint. */
function linkNumbers(s: string): ReactNode {
  return s.split(COMPLAINT_NO).map((part, i) => (i % 2
    ? <Link key={i} className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/complaints/${part}`}>{part}</Link>
    : <Fragment key={i}>{part}</Fragment>));
}

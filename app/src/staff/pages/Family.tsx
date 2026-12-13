// One family (design/prototype/admin-family.html). Loaded through getFamily, which logs the view;
// the member list and last-4 numbers are never readable from Firestore directly.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft, Bath, Crown, Droplets, Eye, EyeOff, Flame, HandCoins, History, House, IdCard, Phone, SearchCheck,
  ShieldCheck, SquarePen, Trash2, Wheat, X, Zap, Hourglass, Check,
} from 'lucide-react';
import { usePageTitle, useToast } from '../../lib/hooks';
import { deleteFamily, getFamily, reasonOf } from '../../lib/callables';
import { useLang } from '../../lib/i18n';
import { shortDate } from '../../lib/format';
import { useErrText } from '../../components/complaint';
import { can, isPradhan, useMe } from '../auth';
import { useL, type LFn } from '../l';
import { ConfirmSheet, Loading, NoPermission } from '../ui';
import {
  FACILITIES, facilityText, followText, gapText, houseText, maskPhone, pensionText, rationShort, rationTag, ynaText,
  type Facility, type FamilyFull, type Follow, type GapKey, type Person,
} from '../family';

const FAC_ICON: Record<Facility, ReactNode> = { toilet: <Bath />, tap: <Droplets />, lpg: <Flame />, power: <Zap /> };

export default function Family() {
  const { id } = useParams();
  const L = useL();
  const me = useMe();
  usePageTitle(L('परिवार', 'Family'));
  if (!can(me, 'families.manage')) return <NoPermission />;
  return <Loader key={id} id={id!} />;
}

function Loader({ id }: { id: string }) {
  const L = useL();
  const [data, setData] = useState<FamilyFull | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const asked = useRef(false);   // one view = one log line, also under StrictMode
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    getFamily({ id }).then(setData, (e) => setErr(reasonOf(e)));
  }, [id]);
  usePageTitle(data ? L(`परिवार ${data.summary.house}`, `Family ${data.summary.house}`) : L('परिवार', 'Family'));
  if (err) {
    return (
      <div className="card card-l" id="fd-error">
        <div className="bold">{err === 'not-found' ? L('यह परिवार नहीं मिला', 'Family not found') : L('परिवार खुल नहीं पाया', 'Could not open the family')}</div>
        <Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/families">{L('परिवार रजिस्टर', 'Family register')}</Link>
      </div>
    );
  }
  return data ? <View f={data} /> : <Loading />;
}

function followTag(f: Follow, L: LFn) {
  return f === 'sanctioned' ? <span className="yn y"><Check />{followText(f, L)}</span>
    : f === 'applied' ? <span className="yn w"><Hourglass />{followText(f, L)}</span>
      : <span className="yn na">{followText(f, L)}</span>;
}

function View({ f }: { f: FamilyFull }) {
  const L = useL();
  const { lang } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const navigate = useNavigate();
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [delErr, setDelErr] = useState('');
  const s = f.summary;
  const d = f.detail;
  const familyGaps = s.gaps.filter((g) => !g.startsWith('pension.'));
  const eligible = d.members.filter((m) => m.age >= 60 || m.widow || m.disabled);
  const withPension = eligible.filter((m) => m.pension !== 'none');

  async function remove(reason: string) {
    setBusy(true);
    setDelErr('');
    try {
      await deleteFamily({ id: f.id, reason });
      toast(L('परिवार हटाया गया', 'Family deleted'));
      navigate(`/staff/families?ward=${s.ward}`, { replace: true });
    } catch (e) {
      setDelErr(errText(e));
      setBusy(false);
    }
  }

  const item = (icon: ReactNode, k: string, v: string, sub: string, gap = false) => (
    <div className={`sitem${gap ? ' gap' : ''}`} key={k}>
      <div className="k">{icon}{k}</div>
      <div className={`v${gap ? ' bad' : ''}`}>{v}</div>
      <div className="xs muted">{sub}</div>
    </div>
  );
  const facSub = (v: string) => (v === 'applied' ? L('आवेदन किया', 'applied') : '');

  return (
    <>
      <Link className="row small semi hide-m" to={`/staff/families?ward=${s.ward}`} style={{ gap: 6, color: 'var(--green-700)', marginBottom: 14 }}><ArrowLeft style={{ width: 18 }} />{L('परिवार रजिस्टर', 'Family register')}</Link>

      <div className="card card-l" style={{ marginBottom: 20 }} id="fd-head">
        <div className="row wrap" style={{ gap: 16, alignItems: 'flex-start' }}>
          <span className="ico lg"><House /></span>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 style={{ fontSize: 20 }}>{L(`${s.head} का परिवार`, `${s.head}'s family`)}</h1>
              <span className={`tag ${rationTag(s.ration)}`}>{rationShort(s.ration, L)}</span>
              <span className="tag">{L(`वार्ड ${s.ward}`, `Ward ${s.ward}`)}</span>
            </div>
            <div className="subtle" style={{ marginTop: 2 }}>{L('मकान', 'House')} {s.house}{s.mohalla ? ` · ${s.mohalla}` : ''} · {L(`${s.size} सदस्य`, `${s.size} members`)}</div>
            <div className="row wrap small" style={{ gap: 16, marginTop: 10 }}>
              <span className="row" style={{ gap: 6 }}><Phone style={{ width: 16, color: 'var(--ink-3)' }} />{maskPhone(d.phone)}</span>
              <span className="row" style={{ gap: 6 }}><IdCard style={{ width: 16, color: 'var(--ink-3)' }} />{L('जन आधार', 'Jan Aadhaar')} {d.janAadhaar4 ? `••••••${d.janAadhaar4}` : '—'}</span>
            </div>
          </div>
          <Link className="btn btn-primary btn-sm" to={`/staff/families/${f.id}/edit`} id="fd-edit"><SquarePen />{L('बदलें', 'Edit')}</Link>
        </div>
      </div>

      <div className="two" style={{ ['--aside' as string]: '340px' }}>
        <div className="stack-l">
          {s.gapCount > 0 && (
            <div className="card" style={{ borderColor: '#f0c4b6', background: '#fffaf7' }} id="fd-gaps">
              <div className="row" style={{ gap: 8, marginBottom: 2 }}><SearchCheck style={{ color: 'var(--terracotta-600)' }} /><span className="bold">{L(`इस परिवार को ये लाभ नहीं मिल रहे (${s.gapCount})`, `Benefits this family is missing (${s.gapCount})`)}</span></div>
              {s.gapPeople.map((g) => (
                <div className="gapline" key={g.pid} data-gap={g.kind}>
                  <span className="ico sm red"><HandCoins /></span>
                  <div style={{ flex: 1 }}><div className="small semi">{g.name} ({g.age}) — {gapText(g.kind, L)}</div></div>
                  {followTag(g.follow, L)}
                </div>
              ))}
              {familyGaps.map((g: GapKey) => (
                <div className="gapline" key={g} data-gap={g}>
                  <span className="ico sm red">{g in FAC_ICON ? FAC_ICON[g as Facility] : g === 'card' ? <Wheat /> : g === 'house' ? <House /> : <IdCard />}</span>
                  <div style={{ flex: 1 }}><div className="small semi">{gapText(g, L)}</div></div>
                  {followTag(s.follow[g] ?? 'none', L)}
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <div className="bold" style={{ marginBottom: 12 }}>{L('कार्ड और योजनाएं', 'Cards and schemes')}</div>
            <div className="sgrid" id="fd-schemes">
              {item(<Wheat />, L('राशन कार्ड', 'Ration card'), rationShort(s.ration, L), d.rationLast4 ? `${L('नंबर', 'No.')} ••••••${d.rationLast4}` : '', s.ration === 'none')}
              {item(<IdCard />, L('मनरेगा जॉब कार्ड', 'MGNREGA job card'), ynaText(s.jobCard, L), s.jobCard === 'yes' && s.jobDays != null ? L(`इस साल ${s.jobDays} दिन काम`, `${s.jobDays} days of work this year`) : '', s.gaps.includes('jobcard'))}
              {item(<House />, L('मकान', 'House'), houseText(s.houseType, L), s.houseType === 'kutcha' && s.follow.house && s.follow.house !== 'none' ? followText(s.follow.house, L) : '', s.houseType === 'kutcha')}
              {FACILITIES.map((k) => item(FAC_ICON[k], facilityText(k, L), s[k] === 'yes' ? L('है', 'Yes') : L('नहीं', 'No'), facSub(s[k]), s[k] !== 'yes'))}
              {item(<HandCoins />, L('पेंशन', 'Pension'), L(`${withPension.length} / ${eligible.length} पात्र`, `${withPension.length} / ${eligible.length} eligible`),
                eligible.filter((m) => m.pension === 'none').map((m) => m.name).join(', '), withPension.length < eligible.length)}
            </div>
          </div>

          <section>
            <div className="section-title"><h2 style={{ fontSize: 17 }}>{L('सदस्य', 'Members')}</h2><span className="subtle">{d.members.length}</span></div>
            <div className="table-wrap" id="fd-members">
              <table className="table">
                <thead><tr><th>{L('नाम', 'Name')}</th><th>{L('रिश्ता', 'Relation')}</th><th>{L('आयु', 'Age')}</th><th>{L('आधार', 'Aadhaar')}</th><th>{L('पेंशन / नोट', 'Pension / note')}</th></tr></thead>
                <tbody>
                  {d.members.map((m: Person) => {
                    const gap = s.gapPeople.find((g) => g.pid === m.id);
                    return (
                      <tr key={m.id} style={gap ? { background: '#fffaf7' } : undefined}>
                        <td className="semi">{m.name} <span className="xs muted">{m.sex === 'm' ? L('पु', 'M') : m.sex === 'f' ? L('म', 'F') : L('अन्य', 'O')}</span></td>
                        <td>{m.rel}</td>
                        <td>{m.age}</td>
                        <td className="aad">{m.aadhaar4 ? <><span className="mask">XXXX XXXX</span>{m.aadhaar4}</> : <span className="muted">—</span>}</td>
                        <td>{gap ? <span className="yn n"><X />{L('पेंशन नहीं', 'No pension')}{m.widow ? L(' · विधवा', ' · widow') : m.disabled ? L(' · दिव्यांग', ' · disabled') : ''}</span>
                          : m.pension !== 'none' ? <span className="small">{pensionText(m.pension, L)} {L('पेंशन', 'pension')}</span>
                            : <span className="small">{m.note ?? '—'}</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="stack-l">
          <div className="card" id="fd-consent">
            <div className="row" style={{ gap: 8, marginBottom: 8 }}><ShieldCheck style={{ color: 'var(--green-700)' }} /><span className="bold">{L('सहमति', 'Consent')}</span></div>
            <div className="small">{L('परिवार ने जानकारी पंचायत रिकॉर्ड में रखने की सहमति दी।', 'The family agreed to keep this information in panchayat records.')}</div>
            {s.consent && <div className="xs muted" style={{ marginTop: 4 }}>{s.consent.at ? shortDate(new Date(s.consent.at), lang) : ''} · {L('सर्वे:', 'survey:')} {s.consent.by}</div>}
          </div>
          <div className="card" id="fd-history">
            <div className="bold" style={{ marginBottom: 10 }}>{L('बदलाव का इतिहास', 'Change history')}</div>
            <div className="timeline">
              {f.history.map((h, i) => (
                <div className="tl done" key={i}>
                  <div className="dot"><History /></div>
                  <div><div className="t small">{h.text}</div><div className="d">{shortDate(new Date(h.at), lang)} · {h.by}</div></div>
                </div>
              ))}
            </div>
          </div>
          <div className="card flat">
            <ul className="checklist small">
              <li><Eye /><span>{L('यह पेज खोलना भी गतिविधि लॉग में दर्ज होता है', 'Opening this page is recorded in the activity log')}</span></li>
              <li><EyeOff /><span>{L('आधार का पूरा नंबर ऐप में कहीं नहीं रखा जाता', 'The full Aadhaar number is never stored in the app')}</span></li>
            </ul>
          </div>
          {isPradhan(me) ? (
            <button className="btn btn-sm" style={{ color: 'var(--st-rejected)', background: 'var(--st-rejected-bg)', alignSelf: 'flex-end' }} onClick={() => setDel(true)} id="fd-delete"><Trash2 />{L('परिवार हटाएं', 'Delete family')}</button>
          ) : (
            <span className="xs muted row" style={{ gap: 4 }}><Crown style={{ width: 14 }} />{L('हटाना केवल प्रधान', 'Only the Pradhan can delete')}</span>
          )}
        </aside>
      </div>

      <ConfirmSheet open={del} onClose={() => setDel(false)} title={L('परिवार हटाएं?', 'Delete this family?')}
        text={L(`${s.head} (मकान ${s.house}) और उसके सभी ${s.size} सदस्य रजिस्टर से हट जाएंगे। यह वापस नहीं होगा।`, `${s.head} (house ${s.house}) and all ${s.size} members will be removed from the register. This cannot be undone.`)}
        confirmLabel={L('हां, हटाएं', 'Yes, delete')} danger needReason reasonLabel={L('हटाने का कारण', 'Reason for deleting')}
        busy={busy} error={delErr} onConfirm={(r) => void remove(r)} />
    </>
  );
}

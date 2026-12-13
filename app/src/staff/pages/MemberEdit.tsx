// Add or change a member, Pradhan only (design/prototype/admin-member.html). Saved by the
// upsertMember callable, which also keeps the member's public Team card in step.
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Archive, ArrowLeft, Briefcase, Hammer, House, IndianRupee, ChartColumn, Crown, FilePen, Info, KeyRound, MapPin, Megaphone, Phone, Power,
  Save, Smartphone, Trash2, UserPlus, UserRound, Vote,
} from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { useTeam, useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { phoneDisplay } from '../../lib/format';
import { deleteMember, setMemberActive, upsertMember } from '../../lib/callables';
import { cleanPhone, phoneSpaced } from '../../lib/complaintFlow';
import { useErrText } from '../../components/complaint';
import { isPradhan, useMe } from '../auth';
import { useAssignedOpenCounts, useMembers } from '../data';
import { useL, type LFn } from '../l';
import { PERMS, type Member, type Perm } from '../types';
import { Avatar, ConfirmSheet, Loading, NoPermission, useAgo } from '../ui';

function permInfo(L: LFn): Record<Perm, { icon: ReactNode; tone: string; name: string; sub?: string }> {
  return {
    'notices.post': { icon: <Megaphone />, tone: 'gold', name: L('सूचना पोस्ट करना', 'Post notices'), sub: L('सूचना बनाना, ऑडियो जोड़ना, नोटिफिकेशन भेजना', 'write notices, add audio, send notifications') },
    'box.control': { icon: <Archive />, tone: '', name: L('शिकायत पेटी खोलना / बंद करना', 'Open / close the complaint box') },
    'complaints.assign': { icon: <UserPlus />, tone: 'blue', name: L('शिकायत सौंपना', 'Assign complaints'), sub: L('नाम वाली शिकायतें सौंपना, दोबारा सौंपना, अस्वीकार करना', 'assign, reassign and reject named complaints') },
    'content.edit': { icon: <FilePen />, tone: 'gold', name: L('सामग्री संपादन', 'Edit content'), sub: L('योजनाएं, विकास कार्य, गैलरी, संपर्क, गांव की जानकारी', 'schemes, works, gallery, contacts, village information') },
    'polls.manage': { icon: <Vote />, tone: '', name: L('मतदान चलाना', 'Run polls'), sub: L('मतदान बनाना, शुरू और बंद करना', 'create, start and close polls') },
    'reports.view': { icon: <ChartColumn />, tone: 'blue', name: L('डैशबोर्ड व ग्राम सभा रिपोर्ट', 'Dashboard & Gram Sabha report') },
    'families.manage': { icon: <House />, tone: 'gold', name: L('परिवार रजिस्टर', 'Family register'), sub: L('वार्ड जानकारी, परिवार जोड़ना/बदलना, सर्वे · आधार के केवल आख़िरी 4 अंक · परिवार हटाना केवल प्रधान', 'ward details, add/edit families, survey · last 4 Aadhaar digits only · only the Pradhan deletes') },
    'works.manage': { icon: <Hammer />, tone: 'blue', name: L('विकास कार्य', 'Development works'), sub: L('कार्य जोड़ना/बदलना, चरण, प्रगति, फोटो, ठेकेदार को किस्तें · कार्य या किस्त हटाना केवल प्रधान', 'add/edit works, stage, progress, photos, contractor payments · only the Pradhan deletes a work or a payment') },
    'budget.manage': { icon: <IndianRupee />, tone: 'gold', name: L('बजट', 'Budget'), sub: L('प्राप्त राशि और अन्य खर्च दर्ज करना · ग्रामवासियों को दिखाना · हटाना केवल प्रधान', 'record money received and other spending · show it to villagers · only the Pradhan deletes') },
  };
}

export default function MemberEdit() {
  const { uid } = useParams();
  const L = useL();
  const me = useMe();
  const members = useMembers();
  usePageTitle(uid ? L('सदस्य बदलें', 'Edit member') : L('सदस्य जोड़ें', 'Add member'));
  if (!isPradhan(me)) return <NoPermission />;
  if (uid && members.loading && !members.data.length) return <Loading />;
  const m = uid ? members.data.find((x) => x.uid === uid) : null;
  if (uid && !m) {
    return (
      <div className="card card-l">
        <div className="bold">{L('यह सदस्य नहीं मिला', 'Member not found')}</div>
        <Link className="btn btn-outline" style={{ marginTop: 12 }} to="/staff/members">{L('सभी सदस्य', 'All members')}</Link>
      </div>
    );
  }
  return <Editor key={uid ?? 'new'} initial={m ?? null} />;
}

function Editor({ initial }: { initial: Member | null }) {
  const L = useL();
  const { tr } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const navigate = useNavigate();
  const ago = useAgo();
  const village = useVillage();
  const team = useTeam();
  const open = useAssignedOpenCounts();
  const wardCount = village.data?.wardCount ?? 11;
  const info = permInfo(L);

  const isNew = !initial;
  const isTheP = initial?.role === 'pradhan';
  const isSelf = initial?.uid === me.uid;
  const [name, setName] = useState(initial?.name ?? '');
  const [phone, setPhone] = useState(initial ? phoneSpaced(initial.phone.replace(/^\+91/, '')) : '');
  const [role, setRole] = useState<'staff' | 'ward'>(initial?.role === 'ward' ? 'ward' : initial ? 'staff' : 'ward');
  const [ward, setWard] = useState<number | ''>(initial?.ward ?? '');
  const [desHi, setDesHi] = useState(initial?.designation?.hi ?? '');
  const [desEn, setDesEn] = useState(initial?.designation?.en ?? '');
  const [perms, setPerms] = useState<Partial<Record<Perm, boolean>>>(() => ({ ...(initial?.perms ?? {}) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const [confirm, setConfirm] = useState<'delete' | 'deactivate' | null>(null);

  const card = initial ? team.data.find((c) => c.memberUid === initial.uid) : null;
  const openCount = initial ? open.get(initial.uid) ?? 0 : 0;
  const shownDes = desHi.trim() || (role === 'ward' ? 'वार्ड पंच' : '');

  async function save() {
    const b: Record<string, boolean> = {};
    const p = cleanPhone(phone);
    if (name.trim().length < 2) b.name = true;
    if (!p) b.phone = true;
    if (!isTheP && role === 'ward' && !ward) b.ward = true;
    if (!isTheP && role === 'staff' && !desHi.trim()) b.des = true;
    setBad(b);
    if (Object.keys(b).length) {
      setErr(b.name ? L('पूरा नाम लिखें', 'Write the full name') : b.phone ? L('10 अंकों का सही मोबाइल नंबर लिखें', 'Enter a valid 10-digit mobile number')
        : b.ward ? L('वार्ड चुनें', 'Choose the ward') : L('पद लिखें, जैसे: ग्राम विकास अधिकारी', 'Write the post, e.g. Village Development Officer'));
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await upsertMember({
        uid: initial?.uid,
        name: name.trim(),
        phone: `+91${p}`,
        role,
        ward: role === 'ward' || isTheP ? (ward === '' ? null : ward) : null,
        designation: desEn.trim() ? { hi: shownDes, en: desEn.trim() } : { hi: shownDes || 'वार्ड पंच' },
        perms: Object.fromEntries(PERMS.map((x) => [x, !!perms[x]])) as Record<Perm, boolean>,
      });
      toast(isNew ? L(`${name.trim()} जोड़े गए — अब वे लॉगिन कर सकते हैं`, `${name.trim()} added — they can log in now`) : L('बदलाव सेव हुए', 'Changes saved'));
      navigate(isNew ? `/staff/members/${res.uid}` : '/staff/members', { replace: isNew });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function act(kind: 'delete' | 'deactivate') {
    if (!initial) return;
    setBusy(true);
    setErr('');
    try {
      if (kind === 'delete') {
        await deleteMember({ uid: initial.uid });
        toast(L(`${initial.name} हटाए गए`, `${initial.name} removed`));
        navigate('/staff/members', { replace: true });
      } else {
        await setMemberActive({ uid: initial.uid, active: !initial.active });
        toast(initial.active ? L('खाता निष्क्रिय किया', 'Account deactivated') : L('खाता फिर चालू किया', 'Account turned back on'));
      }
      setConfirm(null);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-l">
      <Link className="row small semi hide-m" to="/staff/members" style={{ gap: 6, color: 'var(--green-700)' }}><ArrowLeft style={{ width: 18 }} />{L('सदस्य व अनुमतियां', 'Members & permissions')}</Link>
      <div className="two" style={{ ['--aside' as string]: '340px' }}>
        <form className="card card-l" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          {initial && !initial.active && (
            <div className="alert" style={{ marginBottom: 16 }}><div className="ico"><Power /></div>
              <div className="small">{L('यह खाता निष्क्रिय है — यह व्यक्ति लॉगिन नहीं कर सकता।', 'This account is inactive — this person cannot log in.')}</div></div>
          )}
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="form-sec"><UserRound style={{ color: 'var(--green-700)' }} />{L('सदस्य की जानकारी', 'Member details')}</div>
            <div className="grid d-g-2" style={{ gap: 16 }}>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="mb-name">{L('पूरा नाम', 'Full name')} <span className="req">*</span></label>
                <input id="mb-name" className="input" maxLength={60} value={name} aria-invalid={bad.name || undefined} onChange={(e) => setName(e.target.value)} autoComplete="off" />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="mb-phone">{L('मोबाइल नंबर', 'Mobile number')} <span className="req">*</span></label>
                <div className="input with-ic" aria-invalid={bad.phone || undefined}>
                  <Smartphone /><span style={{ color: 'var(--ink-3)' }}>+91</span>
                  <input id="mb-phone" type="tel" inputMode="numeric" maxLength={14} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />
                </div>
                <div className="hint">{isSelf ? L('यह बदला तो अगली बार नए नंबर से लॉगिन करना होगा', 'Change it and you log in with the new number next time') : L('इसी नंबर पर WhatsApp कोड से लॉगिन होगा', 'They log in with a WhatsApp code sent to this number')}</div>
              </div>
            </div>
            {!isTheP && (
              <div className="field" style={{ marginTop: 16 }}>
                <span className="lbl">{L('भूमिका', 'Role')} <span className="req">*</span></span>
                <div className="seg" style={{ maxWidth: 420 }}>
                  <button type="button" className={role === 'staff' ? 'on' : ''} aria-pressed={role === 'staff'} onClick={() => setRole('staff')}><Briefcase />{L('स्टाफ', 'Staff')}</button>
                  <button type="button" className={role === 'ward' ? 'on' : ''} aria-pressed={role === 'ward'} onClick={() => setRole('ward')}><MapPin />{L('वार्ड पंच', 'Ward member')}</button>
                </div>
              </div>
            )}
            <div className="grid d-g-2" style={{ gap: 16, marginTop: 16 }}>
              {(role === 'ward' || isTheP) && (
                <div className="field" style={{ margin: 0 }}>
                  <label className="lbl" htmlFor="mb-ward">{L('वार्ड', 'Ward')} {!isTheP && <span className="req">*</span>}</label>
                  <select id="mb-ward" className="input" value={ward} aria-invalid={bad.ward || undefined} onChange={(e) => setWard(e.target.value ? Number(e.target.value) : '')}>
                    <option value="">{isTheP ? L('कोई नहीं', 'None') : L('वार्ड चुनें', 'Choose a ward')}</option>
                    {Array.from({ length: wardCount }, (_, i) => i + 1).map((w) => <option key={w} value={w}>{L(`वार्ड ${w}`, `Ward ${w}`)}</option>)}
                  </select>
                </div>
              )}
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl" htmlFor="mb-des">{L('पद (टीम पेज पर दिखेगा)', 'Post (shown on the Team page)')} {role === 'staff' && !isTheP && <span className="req">*</span>}</label>
                <input id="mb-des" className="input" maxLength={80} value={desHi} aria-invalid={bad.des || undefined} onChange={(e) => setDesHi(e.target.value)}
                  placeholder={role === 'ward' ? 'वार्ड पंच' : L('जैसे: ग्राम विकास अधिकारी', 'e.g. Village Development Officer')} />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl small" htmlFor="mb-des-en">{L('पद अंग्रेज़ी में (वैकल्पिक)', 'Post in English (optional)')}</label>
                <input id="mb-des-en" className="input" maxLength={80} value={desEn} onChange={(e) => setDesEn(e.target.value)} placeholder={role === 'ward' ? 'Ward member' : 'Village Development Officer'} />
              </div>
            </div>

            {isTheP ? (
              <div className="alert info" style={{ marginTop: 20 }}><div className="ico"><Crown /></div>
                <div className="small">{L('प्रधान के पास सभी अधिकार हैं। प्रधान पद किसी और को देने के लिए ', 'The Pradhan has every right. To hand the post to someone else, use ')}<Link className="semi" to="/staff/transfer">{L('प्रधान पद सौंपें', 'Transfer Pradhan')}</Link>{L(' का उपयोग करें।', '.')}</div></div>
            ) : (
              <>
                <div className="form-sec"><KeyRound style={{ color: 'var(--green-700)' }} />{L('अतिरिक्त अनुमतियां', 'Extra permissions')} <span className="xs muted" style={{ fontWeight: 500 }}>{L('(वैकल्पिक)', '(optional)')}</span></div>
                <div className="alert info" style={{ padding: '10px 14px', marginBottom: 6 }}>
                  <div className="ico" style={{ width: 30, height: 30 }}><Info /></div>
                  <div className="xs">{L('हर सदस्य बिना अनुमति के भी: नाम वाली सभी शिकायतें और किसे सौंपी गईं देख सकता है, अपनी सौंपी गई शिकायत अपडेट कर सकता है, और अपनी प्रोफ़ाइल बदल सकता है।', 'Without any permission every member can see all named complaints and who has them, update complaints given to them and change their own profile.')}</div>
                </div>
                {PERMS.map((p) => (
                  <button key={p} type="button" className="perm" role="switch" aria-checked={!!perms[p]} onClick={() => setPerms((x) => ({ ...x, [p]: !x[p] }))}
                    style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                    <span className={`ico ${info[p].tone}`}>{info[p].icon}</span>
                    <div style={{ flex: 1 }}><div className="small semi">{info[p].name}</div>{info[p].sub && <div className="xs muted">{info[p].sub}</div>}</div>
                    <span className={`toggle${perms[p] ? ' on' : ''}`} />
                  </button>
                ))}
              </>
            )}
          </fieldset>

          {err && <p className="err-text" role="alert" style={{ marginTop: 14 }}>{err}</p>}
          <div className="row wrap" style={{ gap: 10, marginTop: 22 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1, minWidth: 200 }} disabled={busy}>
              {isNew ? <UserPlus /> : <Save />}{busy ? L('सेव हो रहा है…', 'Saving…') : isNew ? L('सदस्य जोड़ें', 'Add member') : L('बदलाव सेव करें', 'Save changes')}
            </button>
            <Link className="btn btn-outline" to="/staff/members">{L('रद्द करें', 'Cancel')}</Link>
          </div>
        </form>

        <aside className="stack-l">
          {isNew ? (
            <div className="card">
              <div className="bold" style={{ marginBottom: 12 }}>{L('जोड़ने के बाद', 'After adding')}</div>
              <ol className="numsteps">
                <li><div><div className="semi">{L('तुरंत लॉगिन कर सकेंगे', 'They can log in at once')}</div><div className="subtle">{L('स्टाफ लॉगिन → मोबाइल नंबर → WhatsApp कोड', 'Staff login → mobile number → WhatsApp code')}</div></div></li>
                <li><div><div className="semi">{L('पंचायत टीम पेज पर कार्ड बनेगा', 'A card appears on the Team page')}</div><div className="subtle">{L('नाम, पद, वार्ड और नंबर के साथ', 'with name, post, ward and number')}</div></div></li>
                <li><div><div className="semi">{L('फोटो और पता वे स्वयं जोड़ेंगे', 'They add their own photo and address')}</div><div className="subtle">{L('"मेरी प्रोफ़ाइल" से — नाम, पद, वार्ड और नंबर केवल आप बदल सकते हैं', 'from “My profile” — only you can change name, post, ward and number')}</div></div></li>
              </ol>
            </div>
          ) : initial && (
            <div className="card">
              <div className="row">
                <Avatar name={initial.name} seed={initial.uid} photoPath={card?.photoPath} size={52} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="bold" style={{ fontSize: 18 }}>{initial.name}</div>
                  <div className="subtle">{phoneDisplay(initial.phone)}</div>
                </div>
              </div>
              <div className="set" style={{ marginTop: 10 }}><div style={{ flex: 1 }} className="small">{L('आखिरी लॉगिन', 'Last login')}</div><div className="small semi">{initial.lastLoginAt ? ago(initial.lastLoginAt.toDate()) : L('कभी नहीं', 'never')}</div></div>
              <div className="set"><div style={{ flex: 1 }} className="small">{L('खुली सौंपी गई शिकायतें', 'Open assigned complaints')}</div><div className="small semi">{openCount}</div></div>
              <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
                <a className="btn btn-outline btn-sm" href={`tel:${initial.phone}`}><Phone />{L('कॉल करें', 'Call')}</a>
                {openCount > 0 && <Link className="btn btn-ghost btn-sm" to="/staff/complaints?status=open">{L('शिकायतें देखें', 'See complaints')}</Link>}
              </div>
            </div>
          )}

          <div className="card">
            <div className="xs muted" style={{ marginBottom: 8 }}>{L('टीम पेज पर ऐसा दिखेगा', 'How it looks on the Team page')}</div>
            <div className="li member" style={{ padding: '10px 0', border: 0 }}>
              {role === 'ward' && ward && !isTheP
                ? <span className="tag" style={{ width: 64, justifyContent: 'center' }}>{L(`वार्ड ${ward}`, `Ward ${ward}`)}</span>
                : <Avatar name={name || '?'} seed={initial?.uid ?? 'new'} photoPath={card?.photoPath} size={44} />}
              <div className="who" style={{ flex: 1, minWidth: 0 }}>
                <div className="n semi">{name.trim() || L('नाम', 'Name')}</div>
                <div className="xs muted">{card ? tr(card.designation) : shownDes}</div>
              </div>
              <span className="ico sm"><Phone /></span>
            </div>
          </div>

          {initial && !isSelf && !isTheP && (
            <div className="card">
              <div className="bold small" style={{ marginBottom: 8 }}>{L('खाता', 'Account')}</div>
              <button type="button" className="btn btn-outline btn-block" disabled={busy} onClick={() => setConfirm('deactivate')}>
                <Power />{initial.active ? L('खाता निष्क्रिय करें', 'Deactivate account') : L('खाता फिर चालू करें', 'Turn account back on')}
              </button>
              <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 8, color: 'var(--terracotta-600)' }} disabled={busy} onClick={() => setConfirm('delete')}>
                <Trash2 />{L('सदस्य हटाएं', 'Remove member')}
              </button>
              <p className="xs muted" style={{ marginTop: 8 }}>{L('निष्क्रिय करने पर व्यक्ति लॉगिन नहीं कर पाएगा पर उसका रिकॉर्ड बना रहेगा। हटाने पर टीम कार्ड भी हट जाएगा।', 'Deactivated: cannot log in, but the record stays. Removed: the Team card goes too.')}</p>
            </div>
          )}
        </aside>
      </div>

      <ConfirmSheet open={confirm !== null} onClose={() => setConfirm(null)} danger={confirm === 'delete'} busy={busy} error={confirm ? err : undefined}
        title={confirm === 'delete' ? L(`${initial?.name} को हटाएं?`, `Remove ${initial?.name}?`)
          : initial?.active ? L(`${initial?.name} का खाता निष्क्रिय करें?`, `Deactivate ${initial?.name}'s account?`) : L(`${initial?.name} का खाता फिर चालू करें?`, `Turn ${initial?.name}'s account back on?`)}
        text={confirm === 'delete'
          ? (openCount ? L(`इनके पास ${openCount} खुली शिकायत है — पहले उसे किसी और को सौंपें।`, `They have ${openCount} open complaint(s) — reassign first.`) : L('लॉगिन, अनुमतियां और टीम कार्ड हट जाएंगे। यह वापस नहीं होगा।', 'Login, permissions and Team card are removed. This cannot be undone.'))
          : initial?.active ? L('यह व्यक्ति तुरंत लॉगआउट हो जाएगा और लॉगिन नहीं कर पाएगा। टीम कार्ड बना रहेगा।', 'They are logged out at once and cannot log in. The Team card stays.') : L('यह व्यक्ति फिर से लॉगिन कर सकेगा।', 'They can log in again.')}
        confirmLabel={confirm === 'delete' ? L('हटाएं', 'Remove') : initial?.active ? L('निष्क्रिय करें', 'Deactivate') : L('चालू करें', 'Turn on')}
        onConfirm={() => confirm && void act(confirm)} />
    </div>
  );
}

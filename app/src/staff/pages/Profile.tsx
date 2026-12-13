// My profile (design/prototype/admin-profile.html): every member keeps their own public Team card
// up to date: photo, address, meeting hours, a message, and whether the number and address show.
// Name, post, ward and number stay with the Pradhan (the rules allow only these fields).
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Camera, ExternalLink, Eye, Image as ImageIcon, Lock, MapPin, Pencil, Phone, Save, Trash2 } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useLang } from '../../lib/i18n';
import { useTeam } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { phoneDisplay } from '../../lib/format';
import { squarePhoto } from '../../lib/image';
import { useErrText } from '../../components/complaint';
import { PersonView, TeamAvatar } from '../../pages/Team';
import type { TeamMember } from '../../types';
import { useMe } from '../auth';
import { upload } from '../fb';
import { useL } from '../l';
import { Loading } from '../ui';

export default function Profile() {
  const L = useL();
  usePageTitle(L('मेरी प्रोफ़ाइल', 'My profile'));
  const me = useMe();
  const team = useTeam();
  if (team.loading && !team.data.length) return <Loading />;
  const card = team.data.find((c) => c.memberUid === me.uid);
  if (!card) {
    return (
      <div className="card card-l" style={{ maxWidth: 560 }}>
        <div className="bold">{L('आपका टीम कार्ड नहीं मिला', 'Your Team card was not found')}</div>
        <p className="subtle" style={{ marginTop: 6 }}>{L('प्रधान से कहें कि सदस्य पेज पर आपकी जानकारी एक बार सेव करें।', 'Ask the Pradhan to save your details once on the Members page.')}</p>
      </div>
    );
  }
  return <Editor key={card.id} card={card} />;
}

function Editor({ card }: { card: TeamMember }) {
  const L = useL();
  const { t, tr } = useLang();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();

  const [photoPath, setPhotoPath] = useState(card.photoPath);
  const [address, setAddress] = useState(card.address ?? '');
  const [hours, setHours] = useState(card.hours?.hi ?? '');
  const [message, setMessage] = useState(card.message?.hi ?? '');
  const [showPhone, setShowPhone] = useState(card.showPhone);
  const [showAddress, setShowAddress] = useState(card.showAddress);
  const [busy, setBusy] = useState<'' | 'photo' | 'save'>('');
  const [err, setErr] = useState('');
  useEffect(() => setErr(''), [address, hours, message]);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr(L('केवल फोटो चुनें', 'Choose a photo'));
    setBusy('photo');
    setErr('');
    try {
      const blob = await squarePhoto(file);
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      setPhotoPath(await upload(`public/team/${card.id}/${Date.now()}.${ext}`, blob, blob.type));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy('');
    }
  }

  async function save() {
    setBusy('save');
    setErr('');
    const keep = (old: TeamMember['hours'], hi: string) => (hi.trim() ? { ...(old ?? {}), hi: hi.trim() } : null);
    try {
      await updateDoc(doc(db, 'team', card.id), {
        photoPath,
        address: address.trim() || null,
        showAddress,
        showPhone,
        hours: keep(card.hours, hours),
        message: keep(card.message, message),
        updatedAt: serverTimestamp(),
        updatedBy: me.uid,
      });
      toast(L('सेव हुआ — टीम पेज पर दिख रहा है', 'Saved — it shows on the Team page now'));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy('');
    }
  }

  const preview: TeamMember = {
    ...card, photoPath, showPhone, showAddress, address: address.trim() || null,
    hours: hours.trim() ? { hi: hours.trim() } : null, message: message.trim() ? { hi: message.trim() } : null,
  };
  const post = `${tr(card.designation)}${card.ward ? ` · ${t('common.ward', { n: card.ward })}` : ''}`;
  const dirty = photoPath !== card.photoPath || (address.trim() || null) !== card.address || showPhone !== card.showPhone
    || showAddress !== card.showAddress || hours.trim() !== (card.hours?.hi ?? '') || message.trim() !== (card.message?.hi ?? '');

  return (
    <div className="two" style={{ ['--aside' as string]: '360px' }}>
      <form className="card card-l" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        <div className="form-sec"><Camera style={{ color: 'var(--green-700)' }} />{L('प्रोफ़ाइल फोटो', 'Profile photo')}</div>
        <div className="photo-edit">
          <TeamAvatar m={preview} xl />
          <div>
            <div className="row wrap" style={{ gap: 8 }}>
              <label className="btn btn-primary btn-sm" aria-disabled={!!busy}>
                <Camera />{busy === 'photo' ? L('लग रही है…', 'Uploading…') : L('फोटो खींचें', 'Take a photo')}
                <input type="file" accept="image/*" capture="user" hidden disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
              </label>
              <label className="btn btn-outline btn-sm" aria-disabled={!!busy}>
                <ImageIcon />{L('गैलरी से चुनें', 'Choose from gallery')}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
              </label>
              {photoPath && <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => setPhotoPath(null)}><Trash2 />{L('फोटो हटाएं', 'Remove photo')}</button>}
            </div>
            <div className="xs muted" style={{ marginTop: 8, lineHeight: 1.6 }}>{L('फोटो चौकोर काटी जाएगी और छोटी हो जाएगी (लगभग 50 KB)। लोकेशन की जानकारी हटा दी जाती है।', 'The photo is cropped square and made small (about 50 KB). Location data is removed.')}</div>
          </div>
        </div>

        <div className="form-sec"><Lock style={{ color: 'var(--green-700)' }} />{L('पंचायत रिकॉर्ड', 'Panchayat record')} <span className="xs muted" style={{ fontWeight: 500 }}>· {L('केवल प्रधान बदल सकते हैं', 'only the Pradhan can change these')}</span></div>
        <div className="grid d-g-2" style={{ gap: 10 }}>
          <div><div className="xs muted" style={{ marginBottom: 4 }}>{L('नाम', 'Name')}</div><div className="ro">{tr(card.name)}<Lock /></div></div>
          <div><div className="xs muted" style={{ marginBottom: 4 }}>{L('पद', 'Post')}</div><div className="ro">{post}<Lock /></div></div>
          <div><div className="xs muted" style={{ marginBottom: 4 }}>{L('मोबाइल नंबर', 'Mobile number')}</div><div className="ro">{card.phone ? phoneDisplay(card.phone) : '—'}<Lock /></div></div>
        </div>

        <fieldset disabled={busy === 'save'} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="form-sec"><Pencil style={{ color: 'var(--green-700)' }} />{L('आपकी जानकारी', 'Your details')}</div>
          <div className="field">
            <label className="lbl" htmlFor="pf-addr">{L('पता', 'Address')}</label>
            <textarea id="pf-addr" className="input" style={{ minHeight: 70, lineHeight: 1.6 }} maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} placeholder={L('जैसे: वार्ड 5, बस स्टैंड के पास, अचरोल', 'e.g. Ward 5, near the bus stand, Achrol')} />
            <div className="counter">{address.length} / 300</div>
          </div>
          <div className="field">
            <label className="lbl" htmlFor="pf-hours">{L('मिलने का समय', 'When to meet')}</label>
            <input id="pf-hours" className="input" maxLength={100} value={hours} onChange={(e) => setHours(e.target.value)} placeholder={L('जैसे: रोज़ शाम 6 से 8 बजे', 'e.g. every day 6 to 8 PM')} />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="pf-msg">{L('गांव वालों के लिए संदेश', 'A message for villagers')} <span className="xs muted" style={{ fontWeight: 500 }}>{L('(वैकल्पिक)', '(optional)')}</span></label>
            <textarea id="pf-msg" className="input" style={{ minHeight: 70, lineHeight: 1.6 }} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
            <div className="counter">{message.length} / 500</div>
          </div>

          <div className="form-sec"><Eye style={{ color: 'var(--green-700)' }} />{L('सबको क्या दिखे', 'What everyone sees')}</div>
          <Switch icon={<Phone />} on={showPhone} onToggle={() => setShowPhone(!showPhone)}
            title={L('मेरा मोबाइल नंबर दिखाएं', 'Show my mobile number')} sub={L('कॉल और WhatsApp बटन दिखेंगे', 'Call and WhatsApp buttons appear')} />
          <Switch icon={<MapPin />} on={showAddress} onToggle={() => setShowAddress(!showAddress)}
            title={L('मेरा पता दिखाएं', 'Show my address')} sub={L('ऐप सार्वजनिक है — पता कोई भी देख सकता है', 'The app is public — anyone can see the address')} />
        </fieldset>

        {err && <p className="err-text" role="alert" style={{ marginTop: 14 }}>{err}</p>}
        <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 20, minHeight: 52 }} disabled={!!busy || !dirty}>
          <Save />{busy === 'save' ? L('सेव हो रहा है…', 'Saving…') : dirty ? L('सेव करें', 'Save') : L('सब सेव है', 'All saved')}
        </button>
        <p className="xs muted" style={{ textAlign: 'center', marginTop: 8 }}>{L('सेव करते ही टीम पेज पर दिखेगा · बदलाव गतिविधि लॉग में दर्ज होता है', 'Shows on the Team page as soon as you save · changes go into the activity log')}</p>
      </form>

      <aside className="stack-l" style={{ position: 'sticky', top: 96, alignSelf: 'start' }}>
        <div className="xs muted semi" style={{ padding: '0 4px' }}>{L('गांव वालों को ऐसा दिखेगा', 'How villagers will see it')}</div>
        <div className="card" style={{ boxShadow: 'var(--shadow-l)' }}><PersonView m={preview} /></div>
        <Link className="row small semi" to="/team" target="_blank" style={{ gap: 6, color: 'var(--green-700)', padding: '0 4px' }}><ExternalLink style={{ width: 16 }} />{L('टीम पेज पर देखें', 'See the Team page')}</Link>
      </aside>
    </div>
  );
}

function Switch({ icon, on, onToggle, title, sub }: { icon: ReactNode; on: boolean; onToggle: () => void; title: string; sub: string }) {
  return (
    <button type="button" className="switch-line" role="switch" aria-checked={on} onClick={onToggle}
      style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
      <span className="ico sm">{icon}</span>
      <div style={{ flex: 1 }}><div className="small semi">{title}</div><div className="xs muted">{sub}</div></div>
      <span className={`toggle${on ? ' on' : ''}`} />
    </button>
  );
}

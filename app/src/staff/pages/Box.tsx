// Complaint box control (design/prototype/admin-box.html): open it (with a closing time, a
// message and a notification to everyone), see how this opening is going, close it, and the history.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Bell, Crown, Info, Lock, LockOpen, UserCog } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { useBox } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { longDate, shortDate, timeOfDay } from '../../lib/format';
import { closeBox, openBox } from '../../lib/callables';
import { useErrText } from '../../components/complaint';
import { can, isPradhan, useMe } from '../auth';
import { useComplaints, useMembers, useSession, useSessions } from '../data';
import { useL } from '../l';
import { Avatar, ConfirmSheet, Loading, roleText } from '../ui';
import { localInput } from '../util';

function defaultClose() {
  const d = new Date();
  d.setHours(17, 0, 0, 0);
  if (d.getTime() < Date.now() + 3600_000) d.setDate(d.getDate() + 1);
  return localInput(d);
}

export default function Box() {
  const L = useL();
  const { lang } = useLang();
  usePageTitle(L('शिकायत पेटी', 'Complaint box'));
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const box = useBox();
  const session = useSession(box.data?.sessionId);
  const sessions = useSessions(10);
  const members = useMembers();
  const complaints = useComplaints(me);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);

  const [closesAt, setClosesAt] = useState(defaultClose);
  const [noEnd, setNoEnd] = useState(false);
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [closing, setClosing] = useState(false);
  const [next, setNext] = useState('');

  if (box.loading && !box.data) return <Loading />;
  const b = box.data;
  const isOpen = !!b?.isOpen;
  const controllers = members.data.filter((m) => m.active && can(m, 'box.control'));

  async function doOpen() {
    setBusy(true);
    setErr('');
    try {
      const end = noEnd ? null : new Date(closesAt);
      if (end && end.getTime() < Date.now() + 10 * 60_000) {
        setErr(L('बंद होने का समय कम से कम 10 मिनट बाद का रखें', 'Set the closing time at least 10 minutes ahead'));
        return;
      }
      await openBox({ closesAt: end ? end.toISOString() : null, message: message.trim() ? { hi: message.trim() } : null, notify });
      toast(L('शिकायत पेटी खुल गई', 'The complaint box is open'));
      setMessage('');
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function doClose() {
    setBusy(true);
    setErr('');
    try {
      await closeBox({ nextOpening: next.trim() ? { hi: next.trim() } : null });
      toast(L('शिकायत पेटी बंद हो गई', 'The complaint box is closed'));
      setClosing(false);
      setNext('');
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const openFor = b?.openedAt ? Math.max(0, Math.floor((now - b.openedAt.toMillis()) / 60_000)) : 0;
  const thisSession = complaints.data.filter((c) => c.boxSessionId === b?.sessionId);
  const wards = new Set(thisSession.map((c) => c.ward)).size;

  return (
    <div className="two" style={{ ['--aside' as string]: '380px' }}>
      <div className="stack-l">
        {isOpen && b ? (
          <section className="card card-l status-open">
            <div className="row-between wrap" style={{ gap: 16 }}>
              <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
                <span className="ico lg" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }}><LockOpen /></span>
                <div>
                  <div className="row" style={{ gap: 10 }}><span className="pulse" /><span className="bold" style={{ fontSize: 22 }}>{L('पेटी खुली है', 'The box is open')}</span></div>
                  <div className="muted small" style={{ marginTop: 4 }}>
                    {b.openedAt && `${shortDate(b.openedAt, lang)} ${timeOfDay(b.openedAt, lang)}`} · <b style={{ color: '#fff' }}>{b.openedBy?.name}</b> {L('ने खोली', 'opened it')}
                    {' · '}{L(`${Math.floor(openFor / 60)} घंटे ${openFor % 60} मिनट से खुली`, `open for ${Math.floor(openFor / 60)} h ${openFor % 60} min`)}
                  </div>
                  {b.closesAt && <div className="muted small">{L(`${longDate(b.closesAt, lang)} ${timeOfDay(b.closesAt, lang)} पर अपने-आप बंद होगी`, `Closes automatically ${longDate(b.closesAt, lang)} ${timeOfDay(b.closesAt, lang)}`)}</div>}
                </div>
              </div>
              <button className="btn" style={{ background: '#fff', color: 'var(--terracotta-600)', minHeight: 52 }} onClick={() => setClosing(true)}><Lock />{L('पेटी बंद करें', 'Close the box')}</button>
            </div>
            <div className="grid g-2 d-g-4" style={{ gap: 10, marginTop: 20 }}>
              <div className="mini"><div className="v">{session.data?.counts.total ?? thisSession.length}</div><div className="xs muted">{L('शिकायतें आईं', 'complaints')}</div></div>
              <div className="mini"><div className="v">{session.data?.counts.anonymous ?? 0}</div><div className="xs muted">{L('गुप्त', 'anonymous')}</div></div>
              <div className="mini"><div className="v">{session.data?.counts.unverified ?? 0}</div><div className="xs muted">{L('बिना कोड', 'without a code')}</div></div>
              <div className="mini"><div className="v">{wards}</div><div className="xs muted">{L('वार्ड से शिकायत', 'wards')}</div></div>
            </div>
            <p className="xs muted" style={{ marginTop: 14 }}><Info className="i-inline" /> {L('बंद करते ही ग्रामवासियों को “पेटी बंद है” दिखेगा। पहले से आई शिकायतें वैसी ही रहेंगी।', 'Once closed, villagers see “box closed”. Complaints already filed stay as they are.')}</p>
          </section>
        ) : (
          <section className="card card-l">
            <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <span className="ico lg" style={{ background: 'var(--line-2)', color: 'var(--ink-2)' }}><Lock /></span>
              <div>
                <div className="bold" style={{ fontSize: 22 }}>{L('पेटी बंद है', 'The box is closed')}</div>
                <div className="subtle">{b?.lastClosedAt ? L(`पिछली बार ${longDate(b.lastClosedAt, lang)} को बंद हुई`, `Last closed ${longDate(b.lastClosedAt, lang)}`) : L('अभी तक नहीं खुली', 'Not opened yet')}</div>
              </div>
            </div>
            <div className="divider" />
            <div className="bold" style={{ marginBottom: 10 }}>{L('पेटी खोलें', 'Open the box')}</div>
            <div className="row2">
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl small" htmlFor="bx-end">{L('कब तक खुली रहे', 'Open until')}</label>
                <input id="bx-end" className="input" type="datetime-local" value={closesAt} min={localInput(new Date())} disabled={noEnd} onChange={(e) => setClosesAt(e.target.value)} />
                <label className="row xs muted" style={{ gap: 6, marginTop: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={noEnd} onChange={(e) => setNoEnd(e.target.checked)} />{L('मैं खुद बंद करूंगा/करूंगी', 'I will close it myself')}
                </label>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="lbl small" htmlFor="bx-msg">{L('ग्रामवासियों को संदेश (वैकल्पिक)', 'Message to villagers (optional)')}</label>
                <textarea id="bx-msg" className="input small" style={{ minHeight: 64 }} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)}
                  placeholder={L('जैसे: पानी और सफ़ाई की शिकायतें प्राथमिकता से देखी जाएंगी', 'e.g. water and cleaning complaints get priority')} />
              </div>
            </div>
            <button type="button" className={`switch-row${notify ? ' on' : ''}`} style={{ marginTop: 14 }} role="switch" aria-checked={notify} onClick={() => setNotify(!notify)}>
              <span className="ico sm"><Bell /></span>
              <div style={{ flex: 1 }}><div className="semi small">{L('सभी ग्रामवासियों को नोटिफिकेशन भेजें', 'Notify all villagers')}</div><div className="xs muted">{L('सूचना पट्ट पर भी "पेटी खुली है" की सूचना लगेगी', 'A “box open” notice is also pinned')}</div></div>
              <span className={`toggle${notify ? ' on' : ''}`} />
            </button>
            {err && <p className="err-text" role="alert">{err}</p>}
            <button className="btn btn-primary btn-block" style={{ marginTop: 16, minHeight: 52 }} onClick={doOpen} disabled={busy}><LockOpen />{busy ? L('खोली जा रही है…', 'Opening…') : L('पेटी खोलें', 'Open the box')}</button>
          </section>
        )}

        <section>
          <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('पिछली बार कब खुली', 'Past openings')}</h2></div>
          {sessions.data.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{L('तारीख', 'Date')}</th><th>{L('समय', 'Time')}</th><th>{L('खोली / बंद की', 'Opened / closed by')}</th><th className="num">{L('शिकायतें', 'Complaints')}</th><th className="num hide-m">{L('गुप्त', 'Anonymous')}</th></tr></thead>
                <tbody>
                  {sessions.data.map((s) => (
                    <tr key={s.id}>
                      <td className="semi"><Link to={`/staff/complaints?session=${s.id}`} style={{ color: 'var(--green-700)' }}>{shortDate(s.openedAt, lang)}</Link></td>
                      <td>{timeOfDay(s.openedAt, lang)} – {s.closedAt ? timeOfDay(s.closedAt, lang) : <span className="badge st-done"><LockOpen />{L('चालू', 'open')}</span>}</td>
                      <td>{s.openedBy?.name ?? '—'}{s.closedBy && s.closedBy.uid !== s.openedBy?.uid ? ` / ${s.closedBy.name}` : ''}{s.autoClosed ? <span className="xs muted"> · {L('अपने-आप बंद', 'auto-closed')}</span> : null}</td>
                      <td className="num">{s.counts.total}</td>
                      <td className="num hide-m">{s.counts.anonymous}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="card subtle">{L('अभी तक पेटी नहीं खुली।', 'The box has not been opened yet.')}</div>}
        </section>
      </div>

      <aside className="stack-l">
        <section className="card">
          <div className="bold" style={{ marginBottom: 4 }}>{L('पेटी के नियम', 'Box rules')}</div>
          <div className="set"><div style={{ flex: 1 }}><div className="semi small">{L('एक मोबाइल नंबर से एक शिकायत', 'One complaint per mobile number')}</div><div className="xs muted">{L('हर बार पेटी खुलने पर', 'each time the box opens')}</div></div><Lock style={{ color: 'var(--ink-3)' }} /></div>
          <div className="set"><div style={{ flex: 1 }}><div className="semi small">{L('WhatsApp कोड से नंबर की पुष्टि', 'Number confirmed by WhatsApp code')}</div><div className="xs muted">{L('बिना WhatsApp वाले एक फ़ोन से एक "सत्यापित नहीं" शिकायत', 'without WhatsApp: one “not verified” complaint per phone')}</div></div><Lock style={{ color: 'var(--ink-3)' }} /></div>
          <div className="set"><div style={{ flex: 1 }}><div className="semi small">{L('गुप्त शिकायत केवल प्रधान को', 'Anonymous complaints go to the Pradhan only')}</div><div className="xs muted">{L('नाम और नंबर सहेजे नहीं जाते', 'no name or number is kept')}</div></div><Lock style={{ color: 'var(--ink-3)' }} /></div>
          <div className="set"><div style={{ flex: 1 }}><div className="semi small">{L('बंद होने से 1 घंटा पहले याद दिलाना', 'Reminder 1 hour before closing')}</div><div className="xs muted">{L('सभी ग्रामवासियों को नोटिफिकेशन', 'notification to all villagers')}</div></div><Lock style={{ color: 'var(--ink-3)' }} /></div>
          <p className="xs muted" style={{ marginTop: 8 }}>{L('ये नियम सबके लिए एक जैसे हैं और ऐप में तय हैं।', 'These rules are the same for everyone and fixed in the app.')}</p>
        </section>

        <section className="card">
          <div className="bold" style={{ marginBottom: 10 }}>{L('पेटी खोल/बंद कर सकते हैं', 'Can open/close the box')}</div>
          {controllers.map((m) => (
            <div key={m.uid} className="row" style={{ padding: '6px 0' }}>
              <Avatar name={m.name} seed={m.uid} size={36} />
              <div style={{ flex: 1 }}><div className="semi small">{m.name}</div><div className="xs muted">{roleText(m, L)}</div></div>
              {isPradhan(m) && <span className="tag gold"><Crown />{L('प्रधान', 'Pradhan')}</span>}
            </div>
          ))}
          {isPradhan(me) && <Link className="row small semi" style={{ marginTop: 8, gap: 4, color: 'var(--green-700)' }} to="/staff/members"><UserCog style={{ width: 16 }} />{L('अनुमति बदलें', 'Change permissions')}</Link>}
        </section>
      </aside>

      <ConfirmSheet open={closing} onClose={() => setClosing(false)} danger busy={busy} error={closing ? err : undefined}
        title={L('शिकायत पेटी बंद करें?', 'Close the complaint box?')}
        text={L('ग्रामवासी अब नई शिकायत नहीं भेज पाएंगे। आई हुई शिकायतें वैसी ही रहेंगी।', 'Villagers can no longer file complaints. Filed complaints stay as they are.')}
        confirmLabel={busy ? L('बंद हो रही है…', 'Closing…') : L('पेटी बंद करें', 'Close the box')} onConfirm={() => void doClose()}>
        <div className="field" style={{ marginTop: 14 }}>
          <label className="lbl small" htmlFor="bx-next">{L('अगली बार कब खुलेगी? (वैकल्पिक, ग्रामवासियों को दिखेगा)', 'When will it open next? (optional, shown to villagers)')}</label>
          <input id="bx-next" className="input" maxLength={200} value={next} onChange={(e) => setNext(e.target.value)} placeholder={L('जैसे: अगले शनिवार सुबह 10 बजे', 'e.g. next Saturday 10 AM')} />
        </div>
      </ConfirmSheet>
    </div>
  );
}

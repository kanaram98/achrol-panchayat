import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Award, Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useTeam } from '../lib/data';
import { publicFileUrl } from '../lib/firebase';
import { phoneDisplay, telHref, waHref } from '../lib/format';
import { usePageTitle } from '../lib/hooks';
import { LoadError, PageHead, SectionTitle, Sheet, Skeleton } from '../components/ui';
import type { TeamMember } from '../types';

/** First letter of a Hindi/English name for the avatar (e.g. "सु" for सुनीता), skipping titles like श्रीमती. */
export function initials(name: string): string {
  const clean = name.replace(/^(श्रीमती|श्री|सुश्री|Smt\.?|Shri)\s+/, '').trim();
  const first = new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(clean)[Symbol.iterator]().next().value;
  return first?.segment ?? '?';
}

// Each person decides whether their number and address are public (switches on their card).
const showsPhone = (m: TeamMember) => !!m.phone && m.showPhone;
const showsAddress = (m: TeamMember) => !!m.address?.trim() && m.showAddress;

/** Profile photo, or the first letter of the name on a coloured circle if there is none (or it fails to load). */
export function TeamAvatar({ m, xl }: { m: TeamMember; xl?: boolean }) {
  const { tr } = useLang();
  const [failed, setFailed] = useState<string | null>(null);
  const photo = m.photoPath && m.photoPath !== failed ? m.photoPath : null;
  return (
    <div className={`avatar${xl ? ' xl' : ''} av${(m.order % 6) + 1}`} aria-hidden="true">
      {photo
        ? <img src={publicFileUrl(photo)} alt="" loading="lazy" decoding="async" onError={() => setFailed(photo)} />
        : initials(tr(m.name))}
    </div>
  );
}

function CallButtons({ m, big }: { m: TeamMember; big?: boolean }) {
  const { t, tr } = useLang();
  if (!showsPhone(m)) return null;
  return big ? (
    <div className="row wrap call-row" style={{ marginTop: 16, gap: 10 }}>
      <a className="btn btn-primary btn-sm" href={telHref(m.phone!)}><Phone />{t('common.call')}</a>
      <a className="btn btn-wa btn-sm" href={waHref(m.phone!)} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a>
    </div>
  ) : (
    <a className="call-btn" href={telHref(m.phone!)} aria-label={`${t('common.call')} ${tr(m.name)}`}><Phone /></a>
  );
}

/** The person's name as a button whose tap area stretches over the whole card (see .tap in the CSS). */
function OpenButton({ m, onOpen, className = '' }: { m: TeamMember; onOpen: (m: TeamMember) => void; className?: string }) {
  const { tr } = useLang();
  return (
    <button type="button" className={`stretch ${className}`} onClick={() => onOpen(m)} aria-haspopup="dialog">
      {tr(m.name)}
    </button>
  );
}

/** A person's details as villagers see them (the Team popup; also the staff profile preview). */
export function PersonView({ m }: { m: TeamMember }) {
  const { t, tr } = useLang();
  const phone = showsPhone(m) ? m.phone : null;
  const address = showsAddress(m) ? m.address : null;
  return (
    <div className="person">
      <div className="person-head">
        <TeamAvatar m={m} xl />
        <span className={`tag${m.group === 'head' ? ' gold' : ''}`}>
          {m.group === 'head' && <Award />}
          {tr(m.designation)}{m.group === 'ward' && m.ward ? ` · ${t('common.ward', { n: m.ward })}` : ''}
        </span>
        <h2>{tr(m.name)}</h2>
      </div>

      {phone || address || m.hours ? (
        <ul className="person-info">
          {phone && (
            <li><Phone /><div><div className="l">{t('team.mobile')}</div><a className="v" href={telHref(phone)}>{phoneDisplay(phone)}</a></div></li>
          )}
          {address && (
            <li><MapPin /><div><div className="l">{t('team.address')}</div><div className="v">{address}</div></div></li>
          )}
          {m.hours && (
            <li><Clock /><div><div className="l">{t('team.hours')}</div><div className="v">{tr(m.hours)}</div></div></li>
          )}
        </ul>
      ) : (
        <p className="subtle person-none">{t('team.noContact')}</p>
      )}

      {m.message && <blockquote className="quote">“{tr(m.message)}”</blockquote>}
      <CallButtons m={m} big />
    </div>
  );
}

function PersonSheet({ m, onClose }: { m: TeamMember | undefined; onClose: () => void }) {
  const { tr } = useLang();
  return (
    <Sheet open={!!m} onClose={onClose} label={m ? tr(m.name) : ''}>
      {m && <PersonView m={m} />}
    </Sheet>
  );
}

export default function Team() {
  const { t, tr } = useLang();
  usePageTitle(t('team.title'));
  const { data, loading, error } = useTeam();
  const head = data.find((m) => m.group === 'head');
  const office = data.filter((m) => m.group === 'office');
  const wards = data.filter((m) => m.group === 'ward').sort((a, b) => (a.ward ?? 0) - (b.ward ?? 0));

  // The open person lives in the URL (?p=t3): the phone's Back button closes the popup,
  // and a link to one person can be shared.
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const openId = params.get('p');
  const selected = openId ? data.find((m) => m.id === openId) : undefined;
  const open = (m: TeamMember) => setParams({ p: m.id }, { preventScrollReset: true, state: { sheet: true } });
  const close = () => {
    if ((location.state as { sheet?: boolean } | null)?.sheet) navigate(-1);
    else setParams({}, { replace: true, preventScrollReset: true });
  };

  return (
    <>
      <PageHead title={t('team.title')} sub={t('team.sub')} />
      {error && <LoadError />}
      {loading && !data.length ? <Skeleton count={4} /> : (
        <>
          {head && (
            <section className="card card-l tap" style={{ background: 'linear-gradient(135deg,var(--green-50),#fff)', marginBottom: 28 }}>
              <div className="grid" style={{ gridTemplateColumns: 'auto 1fr', gap: 20, alignItems: 'center' }}>
                <TeamAvatar m={head} xl />
                <div>
                  <span className="tag gold"><Award />{tr(head.designation)}</span>
                  <h2 style={{ fontSize: 24, marginTop: 6 }}><OpenButton m={head} onOpen={open} /></h2>
                  {head.hours && <div className="subtle">{t('team.hoursLine', { hours: tr(head.hours) })}</div>}
                </div>
              </div>
              {head.message && <blockquote className="quote">“{tr(head.message)}”</blockquote>}
              <CallButtons m={head} big />
            </section>
          )}

          {office.length > 0 && (
            <section style={{ marginBottom: 28 }}>
              <SectionTitle title={t('team.office')} />
              <div className="grid d-g-3">
                {office.map((m) => (
                  <div key={m.id} className="card member tap">
                    <TeamAvatar m={m} />
                    <div className="who"><OpenButton m={m} onOpen={open} className="n" /><div className="subtle">{tr(m.designation)}</div></div>
                    <CallButtons m={m} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {wards.length > 0 && (
            <section>
              <SectionTitle title={t('team.wardMembers')}><span className="subtle">{t('team.wardCount', { n: wards.length })}</span></SectionTitle>
              <div className="list grid d-g-3" style={{ gap: 0 }}>
                {wards.map((m) => (
                  <div key={m.id} className="li member tap">
                    <span className="tag" style={{ width: 64, justifyContent: 'center' }}>{t('common.ward', { n: m.ward })}</span>
                    <div className="who"><OpenButton m={m} onOpen={open} className="n" /></div>
                    <CallButtons m={m} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      <PersonSheet m={selected} onClose={close} />
    </>
  );
}

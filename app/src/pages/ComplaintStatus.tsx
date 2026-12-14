// Complaint status for villagers: complaint number + last 4 digits of the mobile it was filed from
// (complaintStatus, docs/05-api.md). Shows the status only — never notes, names or the assignee.
// A resolved complaint shows the team's "after" photos when there are any, otherwise just the status.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Ban, Camera, Check, ClipboardList, FileText, Hash, Info, Search, ShieldCheck, Smartphone, UserCheck, Wrench } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { usePageTitle } from '../lib/hooks';
import { longDate } from '../lib/format';
import { deviceKey } from '../lib/share';
import { complaintStatus, type ComplaintStatusResult } from '../lib/callables';
import { getLastFiled } from '../lib/complaintFlow';
import { PageHead } from '../components/ui';
import { EmergencyCard, useErrText } from '../components/complaint';

/** "34", "2026-34", "ach 2026 0034" → "ACH-2026-0034"; null when it can't be a complaint number. */
export function cleanNumber(input: string, year = new Date().getFullYear()): string | null {
  const s = input.trim().toUpperCase().replace(/^ACH[\s-]*/, '');
  const full = /^(\d{4})[\s-]+(\d{1,6})$/.exec(s);
  if (full) return `ACH-${full[1]}-${full[2].padStart(4, '0')}`;
  if (/^\d{1,6}$/.test(s)) return `ACH-${year}-${s.padStart(4, '0')}`;
  return null;
}

const STEPS = ['new', 'assigned', 'in_progress', 'resolved'] as const;
const STEP_ICON = { new: FileText, assigned: UserCheck, in_progress: Wrench, resolved: Check } as const;

export default function ComplaintStatus() {
  const { t } = useLang();
  usePageTitle(t('cs.title'));
  const errText = useErrText();
  const [params] = useSearchParams();
  const [number, setNumber] = useState(() => params.get('n') ?? getLastFiled()?.number ?? '');
  const [last4, setLast4] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<ComplaintStatusResult | null>(null);

  async function check(e: FormEvent) {
    e.preventDefault();
    const n = cleanNumber(number);
    if (!n) return setErr(t('cs.numberBad'));
    if (!/^\d{4}$/.test(last4)) return setErr(t('cs.last4Bad'));
    setBusy(true);
    setErr('');
    setRes(null);
    try {
      setNumber(n);
      setRes(await complaintStatus({ number: n, last4, deviceKey: deviceKey() }));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title={t('cs.title')} sub={t('cs.sub')} />
      <div className="split">
        <div className="stack-l">
          <form className="card card-l" onSubmit={check} noValidate id="cs-form">
            <div className="field">
              <label className="lbl" htmlFor="cs-number">{t('cs.number')}</label>
              <div className="input with-ic">
                <Hash />
                <input
                  id="cs-number" autoComplete="off" autoCapitalize="characters" maxLength={20}
                  value={number} onChange={(e) => { setNumber(e.target.value); setErr(''); }} placeholder="ACH-2026-0034"
                />
              </div>
              <div className="hint">{t('cs.numberHint')}</div>
            </div>
            <div className="field" style={{ marginTop: 16 }}>
              <label className="lbl" htmlFor="cs-last4">{t('cs.last4')}</label>
              <div className="input with-ic" style={{ maxWidth: 220 }}>
                <Smartphone /><span style={{ color: 'var(--ink-3)', letterSpacing: 2 }}>••••••</span>
                <input
                  id="cs-last4" type="tel" inputMode="numeric" autoComplete="off" maxLength={4}
                  value={last4} onChange={(e) => { setLast4(e.target.value.replace(/\D/g, '').slice(0, 4)); setErr(''); }}
                  placeholder="1234" style={{ letterSpacing: 4 }}
                />
              </div>
              <div className="hint">{t('cs.last4Hint')}</div>
            </div>
            {err && <p className="err-text" role="alert">{err}</p>}
            <button className="btn btn-primary btn-block" style={{ marginTop: 20, minHeight: 52 }} disabled={busy}>
              <Search />{busy ? t('cs.checking') : t('cs.check')}
            </button>
          </form>

          {res && <Result r={res} />}
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <div className="card">
            <div className="bold" style={{ marginBottom: 10 }}>{t('cs.whatTitle')}</div>
            <ul className="checklist">
              <li><Check /><span>{t('cs.what1')}</span></li>
              <li><Camera /><span>{t('cs.what2')}</span></li>
              <li><ShieldCheck /><span>{t('cs.what3')}</span></li>
            </ul>
          </div>
          <Link className="card card-link" to="/complaint"><span className="ico"><ClipboardList /></span><div><div className="bold">{t('cs.toBox')}</div><div className="subtle">{t('cs.toBoxSub')}</div></div></Link>
          <EmergencyCard />
        </aside>
      </div>
    </>
  );
}

function Result({ r }: { r: ComplaintStatusResult }) {
  const { t, lang } = useLang();
  const ref = useRef<HTMLElement>(null);
  // On a phone the result is below the form: bring it into view.
  useEffect(() => { ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [r]);
  const date = (ms: number) => longDate(new Date(ms), lang);
  const rejected = r.status === 'rejected';
  const at = rejected ? 0 : STEPS.indexOf(r.status as (typeof STEPS)[number]);
  const steps = rejected ? (['new'] as const) : STEPS;

  return (
    <section ref={ref} className="card card-l" id="cs-result" data-status={r.status} aria-live="polite" style={{ scrollMarginTop: 84 }}>
      <div className="row-between" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div>
          <div className="xs muted">{t('cs.number')}</div>
          <div className="bold" style={{ fontSize: 20 }}>{r.number}</div>
          <div className="subtle">{t(`cf.cat.${r.category}`)} · {t('common.ward', { n: r.ward })}</div>
        </div>
        <span className={`badge ${BADGE[r.status]}`}>{t(`cs.st.${r.status}`)}</span>
      </div>

      <div className="timeline" style={{ marginTop: 22 }}>
        {steps.map((s, i) => {
          const Icon = STEP_ICON[s];
          const cls = i < at || r.status === 'resolved' || rejected ? 'done' : i === at ? 'now' : '';
          return (
            <div key={s} className={`tl ${cls}`} data-step={s}>
              <span className="dot"><Icon /></span>
              <div>
                <div className="t">{t(`cs.step.${s}`)}</div>
                {i === 0 && <div className="d">{date(r.filedAt)}</div>}
                {i === at && i > 0 && <div className="d">{date(r.statusAt)}</div>}
                {i === at && !rejected && r.status !== 'resolved' && <div className="n">{t(`cs.now.${s}`)}</div>}
              </div>
            </div>
          );
        })}
        {rejected && (
          <div className="tl stop" data-step="rejected">
            <span className="dot"><Ban /></span>
            <div>
              <div className="t">{t('cs.step.rejected')}</div>
              <div className="d">{date(r.statusAt)}</div>
              <div className="n">{t('cs.now.rejected')}</div>
            </div>
          </div>
        )}
      </div>

      {r.status === 'resolved' && r.photos.length > 0 && (
        <div style={{ marginTop: 20 }} id="cs-photos">
          <div className="semi" style={{ marginBottom: 10 }}>{t('cs.afterPhotos')}</div>
          <div className="grid g-2 tight" style={{ gap: 10 }}>
            {r.photos.map((p, i) => (
              <img key={i} src={p} alt={t('cs.afterPhotoN', { n: i + 1 })} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12 }} />
            ))}
          </div>
        </div>
      )}

      <div className="alert info" style={{ marginTop: 20 }}>
        <div className="ico" style={{ width: 32, height: 32 }}><Info /></div>
        <div className="xs">{t('cs.office')}</div>
      </div>
    </section>
  );
}

const BADGE: Record<ComplaintStatusResult['status'], string> = {
  new: 'st-new', assigned: 'st-pending', in_progress: 'st-progress', resolved: 'st-done', rejected: 'st-rejected',
};

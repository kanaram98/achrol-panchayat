// Pieces shared by the complaint-filing steps (/complaint, /complaint/code, /complaint/form, …).
import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import { Check, ChevronRight, Construction, Droplets, Ellipsis, Lamp, Search, Siren, Trash2, Waves, Zap } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBox, useContacts } from '../lib/data';
import { reasonOf, waitOf, type ComplaintCategory } from '../lib/callables';
import { EmergencyTiles, PageHead, Skeleton } from './ui';
import { useBoxLine } from '../pages/Home';
import type { BoxSettings } from '../types';

export const CATEGORIES: { id: ComplaintCategory; icon: ReactNode; tone: string }[] = [
  { id: 'water', icon: <Droplets />, tone: '' },
  { id: 'streetlight', icon: <Lamp />, tone: 'gold' },
  { id: 'drain', icon: <Waves />, tone: 'blue' },
  { id: 'sanitation', icon: <Trash2 />, tone: '' },
  { id: 'road', icon: <Construction />, tone: 'red' },
  { id: 'electricity', icon: <Zap />, tone: 'gold' },
  { id: 'other', icon: <Ellipsis />, tone: 'blue' },
];
export const categoryIcon = (id: string) => CATEGORIES.find((c) => c.id === id)?.icon ?? <Ellipsis />;

export function Stepper({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useLang();
  const names = [t('cf.step1'), t('cf.step2'), t('cf.step3')];
  return (
    <ol className="stepper" aria-label={t('cf.step', { n: step })}>
      {names.map((name, i) => {
        const n = i + 1;
        return (
          <li key={n} className={n < step ? 'done' : n === step ? 'on' : ''} aria-current={n === step ? 'step' : undefined}>
            <span className="n">{n < step ? <Check /> : n}</span>{name}
          </li>
        );
      })}
    </ol>
  );
}

/** Link to the status check (pages/ComplaintStatus), optionally with a number filled in. */
export function StatusLink({ number }: { number?: string }) {
  const { t } = useLang();
  return (
    <Link className="card card-link" to={number ? `/complaint/status?n=${encodeURIComponent(number)}` : '/complaint/status'} data-status-link>
      <span className="ico blue"><Search /></span>
      <div><div className="bold">{t('cs.link')}</div><div className="subtle">{t('cs.linkSub')}</div></div>
      <ChevronRight style={{ marginLeft: 'auto' }} />
    </Link>
  );
}

export function EmergencyCard() {
  const { t } = useLang();
  const contacts = useContacts();
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 10 }}><span className="ico sm red"><Siren /></span><div className="bold">{t('box.emergencyTitle')}</div></div>
      <p className="subtle" style={{ marginBottom: 12 }}>{t('box.emergencyText')}</p>
      <EmergencyTiles contacts={contacts.data} />
    </div>
  );
}

/** Translated text for a failed call; unknown reasons fall back to a generic line. */
export function useErrText() {
  const { t } = useLang();
  return (e: unknown) => {
    const key = `err.${reasonOf(e)}`;
    const s = t(key, { n: waitOf(e) });
    return s === key ? t('err.unknown') : s;
  };
}

/**
 * Frame for steps 2 and 3: page head with the box line, and a guard that sends the villager
 * back to the first step when the box is (or becomes) closed.
 */
export function StepPage({ crumb, children }: { crumb: string; children: (box: BoxSettings) => ReactNode }) {
  const { t } = useLang();
  const { data: box, loading } = useBox();
  const line = useBoxLine(box);
  if (loading && !box) return <><PageHead title={t('cf.title')} /><Skeleton h={320} count={1} /></>;
  if (!box?.isOpen) return <Navigate to="/complaint" replace />;
  return (
    <>
      <PageHead title={t('cf.title')} sub={line} crumbs={<><Link to="/complaint">{t('cf.title')}</Link> / {crumb}</>} />
      {children(box)}
    </>
  );
}

// Shown when the server says this number already filed in the current box session
// (one complaint per number per opening).
import { Link, useNavigate } from 'react-router';
import { CircleCheck, Clock, Hand, Hash, House, Lock, Smartphone } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBox } from '../lib/data';
import { usePageTitle } from '../lib/hooks';
import { relDay } from '../lib/format';
import { getLastFiled, setFlow } from '../lib/complaintFlow';
import { CATEGORIES, EmergencyCard, StatusLink, categoryIcon } from '../components/complaint';
import { PageHead } from '../components/ui';
import { useBoxLine } from './Home';

export default function ComplaintFiled() {
  const { t, lang } = useLang();
  usePageTitle(t('cf.title'));
  const navigate = useNavigate();
  const { data: box } = useBox();
  const line = useBoxLine(box);
  const last = getLastFiled();
  const mine = last && box?.sessionId && last.sessionId === box.sessionId ? last : null;

  function otherNumber() {
    setFlow(null);
    navigate('/complaint', { replace: true });
  }

  return (
    <>
      <PageHead title={t('cf.title')} sub={line} />
      <div className="split">
        <section className="card card-l">
          <div className="card flat" style={{ background: 'var(--st-pending-bg)', borderColor: '#f1d29c', padding: 20 }}>
            <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
              <span className="ico" style={{ background: '#fff', color: 'var(--st-pending)' }}><Hand /></span>
              <div>
                <div className="bold" style={{ fontSize: 18, color: '#6b3f00' }}>{t('cf.filedTitle')}</div>
                <p className="small" style={{ color: '#6b3f00', marginTop: 4 }}>{t('cf.filedText')}</p>
                {mine && (
                  <div className="row wrap small" style={{ gap: '6px 16px', marginTop: 12, color: '#6b3f00' }}>
                    <Link to={`/complaint/done/${mine.number}`} className="row" style={{ gap: 6 }}><Hash style={{ width: 16 }} /><b>{mine.number}</b></Link>
                    <span className="row" style={{ gap: 6 }}>{categoryIcon(mine.category)}{t(`cf.cat.${mine.category}`)}</span>
                    <span className="row" style={{ gap: 6 }}><Clock style={{ width: 16 }} />{relDay(new Date(mine.at), lang, t, true)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="cat-grid" style={{ marginTop: 20, opacity: 0.35, pointerEvents: 'none' }} aria-hidden="true">
            {CATEGORIES.slice(0, 4).map((c) => <div className="cat" key={c.id}><span className={`ico sm ${c.tone}`}>{c.icon}</span>{t(`cf.cat.${c.id}`)}</div>)}
          </div>
          <button className="btn btn-block" style={{ marginTop: 20, background: 'var(--line)', color: 'var(--ink-3)' }} disabled>
            <Lock />{t('cf.filedNoMore')}
          </button>

          <div className="grid d-g-2" style={{ gap: 10, marginTop: 12 }}>
            <button className="btn btn-outline" onClick={otherNumber}><Smartphone />{t('cf.tryOtherNumber')}</button>
            <Link className="btn btn-outline" to="/"><House />{t('cf.goHome')}</Link>
          </div>
        </section>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <StatusLink number={mine?.number} />
          <div className="card">
            <div className="bold" style={{ marginBottom: 10 }}>{t('cf.otherProblem')}</div>
            <ul className="checklist small">
              <li><CircleCheck /><span>{t('cf.other1')}</span></li>
              <li><CircleCheck /><span>{t('cf.other2')}</span></li>
              <li><CircleCheck /><span>{t('cf.other3')}</span></li>
            </ul>
            <Link className="btn btn-outline btn-sm" style={{ marginTop: 12 }} to="/team">{t('box.talkWard')}</Link>
          </div>
          <EmergencyCard />
        </aside>
      </div>
    </>
  );
}

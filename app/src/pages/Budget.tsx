import { Link, useSearchParams } from 'react-router';
import { Building, ChevronRight, Droplets, Hammer, Info, Landmark, Lightbulb, MessageCircleQuestion, Route, Waves } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLang } from '../lib/i18n';
import { useBudget, useWorks } from '../lib/data';
import { currentFY, lakhNumber, longDate, recentFYs, wardsLabel } from '../lib/format';
import { budgetTotals, HEADS, lakh2 } from '../lib/works';
import { usePageTitle } from '../lib/hooks';
import { DummyNote, Empty, Skeleton } from '../components/ui';
import type { WorkKind } from '../types';

const KIND_ICON: Record<WorkKind, ReactNode> = {
  road: <Route />, water: <Droplets />, drain: <Waves />, building: <Building />, light: <Lightbulb />, pond: <Waves />, other: <Hammer />,
};

export default function Budget() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('budget.title'));
  const [params, setParams] = useSearchParams();
  const years = recentFYs();
  const fy = years.includes(params.get('fy') ?? '') ? params.get('fy')! : currentFY();
  const budget = useBudget(fy);
  const works = useWorks(fy);
  // Hidden while open: the listener gets a permission error but keeps the old data.
  const b = budget.data && budget.data.visible && !budget.error ? budget.data : null;

  const tot = budgetTotals(b);
  const lakh = (n: number) => `₹${lakhNumber(n)} ${t('works.lakh')}`;
  // The bar is as long as the money received (or the money spent, if more was spent).
  const whole = Math.max(tot.received, tot.works + tot.other, 1);
  const left = Math.max(tot.received - tot.works - tot.other, 0);
  const sources = [...tot.rows].sort((x, y) => y.received - x.received);
  const spentWorks = [...works.data].filter((w) => (w.spentAmount ?? 0) > 0)
    .sort((x, y) => (y.spentAmount ?? 0) - (x.spentAmount ?? 0));
  const heads = HEADS.map((h) => ({ h, amount: b?.other?.[h] ?? 0 })).filter((r) => r.amount > 0).sort((x, y) => y.amount - x.amount);
  const maxHead = Math.max(...heads.map((r) => r.amount), 1);

  return (
    <>
      <div className="crumbs" style={{ marginBottom: 16 }}>
        <Link to="/">{t('nav.home')}</Link> / <Link to="/works">{t('works.title')}</Link> / {t('budget.title')}
      </div>
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 18 }}>
        <div className="page-head" style={{ margin: 0 }}>
          <h1>{t('budget.title')}</h1>
          <p>{t('budget.sub')}</p>
        </div>
        <div className="chips" id="bv-years">
          {years.map((y) => (
            <button key={y} className={`chip${fy === y ? ' on' : ''}`} onClick={() => setParams({ fy: y }, { replace: true })}>{y}</button>
          ))}
        </div>
      </div>

      {budget.loading && !budget.data && !budget.error ? <Skeleton h={160} count={2} /> : !b ? <Empty text={t('budget.none')} /> : (
        <>
          <section className="card card-l" style={{ marginBottom: 24 }} id="bv-total">
            <div className="grid" style={{ gap: 12, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div><div className="subtle">{t('budget.got')}</div><div className="money-big">₹{lakhNumber(tot.received)} <span className="small muted">{t('works.lakh')}</span></div></div>
              <div><div className="subtle">{t('budget.spent')}</div><div className="money-big">₹{lakhNumber(tot.spent)} <span className="small muted">{t('works.lakh')}</span></div></div>
              <div><div className="subtle">{t('budget.left')}</div><div className="money-big">₹{lakhNumber(tot.balance)} <span className="small muted">{t('works.lakh')}</span></div></div>
            </div>
            <div className="split2" role="img" aria-label={t('budget.splitTitle', { works: lakh(tot.works), other: lakh(tot.other), left: lakh(left) })}
              title={t('budget.splitTitle', { works: lakh(tot.works), other: lakh(tot.other), left: lakh(left) })}>
              {tot.works > 0 && <span style={{ width: `${(tot.works / whole) * 100}%`, background: 'var(--green-800)' }} />}
              {tot.other > 0 && <span style={{ width: `${(tot.other / whole) * 100}%`, background: 'var(--green-600)' }} />}
              {left > 0 && <span style={{ width: `${(left / whole) * 100}%`, background: 'var(--line)' }} />}
            </div>
            <div className="key">
              <span><i style={{ background: 'var(--green-800)' }} />{t('budget.works')} {lakh(tot.works)}</span>
              <span><i style={{ background: 'var(--green-600)' }} />{t('budget.other')} {lakh(tot.other)}</span>
              <span><i style={{ background: 'var(--line)' }} />{t('budget.left')} {lakh(left)}</span>
            </div>
          </section>

          <div className="split">
            <div className="stack-l">
              <section className="card" id="bv-sources">
                <div className="section-title"><h2><span className="ico sm"><Landmark /></span>{t('budget.sources')}</h2><span className="subtle">{t('works.inLakh')}</span></div>
                {sources.map((r) => {
                  const pct = r.received ? Math.round((r.spent / r.received) * 100) : 0;
                  return (
                    <div className="src" key={r.f}>
                      <div className="row-between" style={{ gap: 8 }}>
                        <span className="semi">{t(`works.fund.${r.f}`)}{t(`works.fundNote.${r.f}`, { defaultValue: '' }) && <span className="xs muted"> · {t(`works.fundNote.${r.f}`)}</span>}</span>
                        <span className="bold">{lakhNumber(r.received)}</span>
                      </div>
                      <div className="row" style={{ gap: 8, marginTop: 6 }}>
                        <div className="progress" style={{ flex: 1 }}><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                        <span className="xs muted">{t('budget.spentPct', { pct })}</span>
                      </div>
                    </div>
                  );
                })}
              </section>

              <section id="bv-works">
                <div className="section-title"><h2>{t('budget.perWork')}</h2><Link to="/works">{t('budget.allWorks')} <ChevronRight /></Link></div>
                {spentWorks.length === 0 ? <Empty text={t('budget.noWorks')} /> : (
                  <>
                    <div className="list">
                      {spentWorks.map((w) => (
                        <Link key={w.id} className="li tap" style={{ alignItems: 'center', color: 'inherit' }} to={`/works/${w.id}`}>
                          <span className="ico sm">{KIND_ICON[w.kind] ?? <Hammer />}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="small semi">{tr(w.title)}</div>
                            <div className="xs muted">{wardsLabel(w.wards, t)} · {w.status === 'completed' ? t('works.status.completed') : t('budget.workPct', { pct: w.progress })}</div>
                          </div>
                          <span className="bold small" style={{ whiteSpace: 'nowrap' }}>₹{lakh2(w.spentAmount ?? 0)} / {lakh2(w.sanctionedAmount)}</span>
                        </Link>
                      ))}
                    </div>
                    <p className="subtle xs" style={{ marginTop: 8 }}>{t('budget.perWorkNote')}</p>
                  </>
                )}
              </section>
            </div>

            <aside className="stack-l">
              {heads.length > 0 && (
                <section className="card" id="bv-other">
                  <div className="row-between" style={{ marginBottom: 10 }}><div className="bold">{t('budget.otherTitle')}</div><span className="subtle">{t('works.inLakh')}</span></div>
                  <div className="bars">
                    {heads.map((r, i) => (
                      <div key={r.h} className="bar-row" title={`${t(`works.head.${r.h}`)}: ${lakh(r.amount)}`}>
                        <span className="lbl">{t(`works.headShort.${r.h}`)}</span>
                        <span className="track"><span className={`fill${i === 0 ? ' hi' : ''}`} style={{ width: `${(r.amount / maxHead) * 100}%` }} /></span>
                        <span className="v">{lakhNumber(r.amount)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <section className="card flat">
                <div className="row" style={{ gap: 8, marginBottom: 6 }}><Info style={{ color: 'var(--green-700)' }} /><span className="small semi">{t('budget.source')}</span></div>
                <p className="xs muted">{t('budget.sourceText', { date: longDate(b.updatedAt ?? new Date(), lang) })}</p>
              </section>
              <Link className="card row" style={{ gap: 12 }} to="/complaint" id="bv-ask">
                <span className="ico sm gold"><MessageCircleQuestion /></span>
                <div style={{ flex: 1 }}><div className="small semi">{t('budget.ask')}</div><div className="xs muted">{t('budget.askSub')}</div></div>
                <ChevronRight style={{ color: 'var(--ink-3)' }} />
              </Link>
            </aside>
          </div>
        </>
      )}
      <DummyNote>{t('workDetail.dummy')}</DummyNote>
    </>
  );
}

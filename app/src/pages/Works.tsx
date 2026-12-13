import { useState } from 'react';
import { Download, Hammer, IndianRupee, Users, Wallet } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { useBudget, useWorks } from '../lib/data';
import { publicFileUrl } from '../lib/firebase';
import { currentFY, lakhNumber, money, num, recentFYs, shortDate, wardsLabel } from '../lib/format';
import { downloadCsv } from '../lib/share';
import { usePageTitle } from '../lib/hooks';
import { DummyNote, Empty, LoadError, PageHead, Progress, Skeleton, WorkStatus } from '../components/ui';
import type { Budget, Work } from '../types';

type StatusFilter = 'all' | Work['status'];

function Bars({ rows }: { rows: Budget['received'] }) {
  const { tr } = useLang();
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <div className="bars wide">
      {rows.map((r, i) => (
        <div key={i} className="bar-row" title={`${tr(r.label)}: ₹${lakhNumber(r.amount)}`}>
          <span className="lbl">{tr(r.label)}</span>
          <span className="track"><span className={`fill${i === 0 ? ' hi' : ''}`} style={{ width: `${(r.amount / max) * 100}%` }} /></span>
          <span className="v">{lakhNumber(r.amount)}</span>
        </div>
      ))}
    </div>
  );
}

export default function Works() {
  const { t, tr, lang } = useLang();
  usePageTitle(t('works.title'));
  const [fy, setFy] = useState(currentFY());
  const [status, setStatus] = useState<StatusFilter>('all');
  const [ward, setWard] = useState<number | 'all'>('all');
  const works = useWorks(fy);
  const budget = useBudget(fy).data;

  const count = (s: StatusFilter) => works.data.filter((w) => s === 'all' || w.status === s).length;
  const wardsUsed = [...new Set(works.data.flatMap((w) => w.wards))].sort((a, b) => a - b);
  const list = works.data.filter((w) =>
    (status === 'all' || w.status === status) && (ward === 'all' || w.wards.length === 0 || w.wards.includes(ward)));

  const received = budget?.received.reduce((s, r) => s + r.amount, 0) ?? 0;
  const spent = budget?.spent.reduce((s, r) => s + r.amount, 0) ?? 0;
  const pct = received ? Math.round((spent / received) * 100) : 0;

  function exportCsv() {
    downloadCsv(`vikas-karya-${fy}.csv`, [
      [t('works.col.work'), t('works.col.ward'), t('works.col.fund'), t('works.col.cost'), t('works.col.progress'), t('works.col.status')],
      ...list.map((w) => [tr(w.title), wardsLabel(w.wards, t), tr(w.fundSource), w.sanctionedAmount, `${w.progress}%`, t(`works.status.${w.status}`)]),
    ]);
  }

  return (
    <>
      <PageHead title={t('works.title')} sub={t('works.sub')}>
        <div className="chips">
          {recentFYs().map((y) => (
            <button key={y} className={`chip${fy === y ? ' on' : ''}`} onClick={() => { setFy(y); setStatus('all'); setWard('all'); }}>{y}</button>
          ))}
        </div>
      </PageHead>

      {works.error && <LoadError />}

      {budget && (
        <>
          <section className="grid g-2 d-g-4" style={{ marginBottom: 24 }}>
            <div className="card stat"><div className="label"><IndianRupee />{t('works.received')}</div><div className="num">₹{lakhNumber(received)} <span className="small muted">{t('works.lakh')}</span></div><div className="delta">{t('works.year', { fy })}</div></div>
            <div className="card stat"><div className="label"><Wallet />{t('works.spent')}</div><div className="num">₹{lakhNumber(spent)} <span className="small muted">{t('works.lakh')}</span></div><div className="progress" style={{ marginTop: 8 }}><i style={{ width: `${pct}%` }} /></div><div className="delta">{t('works.spentPct', { pct })}</div></div>
            <div className="card stat"><div className="label"><Hammer />{t('works.total')}</div><div className="num">{works.data.length}</div><div className="delta">{t('works.breakdown', { done: count('completed'), ongoing: count('ongoing'), planned: count('planned') })}</div></div>
            {budget.mgnregaPersonDays != null && (
              <div className="card stat"><div className="label"><Users />{t('works.mgnrega')}</div><div className="num">{num(budget.mgnregaPersonDays)}</div><div className="delta">{t('works.personDays')}</div></div>
            )}
          </section>
          <section className="grid d-g-2" style={{ marginBottom: 28 }}>
            <div className="card"><div className="row-between" style={{ marginBottom: 14 }}><div className="bold">{t('works.whereFrom')}</div><span className="subtle">{t('works.inLakh')}</span></div><Bars rows={budget.received} /></div>
            <div className="card"><div className="row-between" style={{ marginBottom: 14 }}><div className="bold">{t('works.spentOn')}</div><span className="subtle">{t('works.inLakh')}</span></div><Bars rows={budget.spent} /></div>
          </section>
        </>
      )}

      <section>
        <div className="section-title">
          <h2>{t('works.all')}</h2>
          {list.length > 0 && <button className="row small bold" style={{ color: 'var(--green-700)', background: 'none', border: 0, cursor: 'pointer', gap: 4 }} onClick={exportCsv}><Download />{t('works.download')}</button>}
        </div>
        <div className="chips" style={{ marginBottom: 14 }}>
          {(['all', 'ongoing', 'completed', 'planned'] as const).map((s) => (
            <button key={s} className={`chip${status === s ? ' on' : ''}`} onClick={() => setStatus(s)}>
              {t(`works.filter.${s}`)} {count(s)}
            </button>
          ))}
          {wardsUsed.length > 0 && (
            <select className="chip" value={ward} onChange={(e) => setWard(e.target.value === 'all' ? 'all' : Number(e.target.value))} aria-label={t('works.chooseWard')}>
              <option value="all">{t('works.chooseWard')}</option>
              {wardsUsed.map((w) => <option key={w} value={w}>{t('common.ward', { n: w })}</option>)}
            </select>
          )}
        </div>

        {works.loading && !works.data.length ? <Skeleton count={3} /> : list.length === 0 ? <Empty text={t('works.none')} /> : (
          <>
            <div className="table-wrap hide-m">
              <table className="table">
                <thead><tr>
                  <th>{t('works.col.work')}</th><th>{t('works.col.ward')}</th><th>{t('works.col.fund')}</th>
                  <th className="num">{t('works.col.cost')}</th><th style={{ width: 200 }}>{t('works.col.progress')}</th><th>{t('works.col.status')}</th>
                </tr></thead>
                <tbody>
                  {list.map((w) => (
                    <tr key={w.id}>
                      <td className="semi">{tr(w.title)}<WorkPhotos w={w} height={56} /></td>
                      <td>{w.wards.length ? w.wards.join(', ') : t('common.all')}</td>
                      <td>{tr(w.fundSource)}</td>
                      <td className="num">{money(w.sanctionedAmount, lang)}</td>
                      <td><Progress value={w.progress} /></td>
                      <td><WorkStatus status={w.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid only-m">
              {list.map((w) => (
                <div key={w.id} className="card work">
                  <div className="row-between"><span className="tag">{wardsLabel(w.wards, t)}</span><WorkStatus status={w.status} /></div>
                  <div className="bold" style={{ marginTop: 8 }}>{tr(w.title)}</div>
                  <div className="meta2">
                    <span>{money(w.sanctionedAmount, lang)}</span><span>{tr(w.fundSource)}</span>
                    {w.status === 'completed' && w.endDate && <span>{t('works.completedOn', { date: shortDate(w.endDate, lang) })}</span>}
                    {w.status !== 'completed' && w.startDate && <span>{t('works.startedOn', { date: shortDate(w.startDate, lang) })}</span>}
                  </div>
                  {w.status === 'ongoing' && <div style={{ marginTop: 10 }}><Progress value={w.progress} /></div>}
                  <WorkPhotos w={w} height={90} />
                </div>
              ))}
            </div>
          </>
        )}
        <DummyNote>{t('works.dummy')}</DummyNote>
      </section>
    </>
  );
}

/** First "before" and latest "after" photo of a work, when there are any. */
function WorkPhotos({ w, height }: { w: Work; height: number }) {
  const { t } = useLang();
  const before = w.photos?.before?.[0];
  const after = w.photos?.after?.at(-1);
  if (!before && !after) return null;
  const one = (path: string, label: string) => (
    <a className="work-ph" href={publicFileUrl(path)} target="_blank" rel="noreferrer" style={{ height, flex: '0 1 50%' }}>
      <img src={publicFileUrl(path)} alt={label} loading="lazy" /><span className="ph-note">{label}</span>
    </a>
  );
  return (
    <div className="row" style={{ marginTop: 10, gap: 8, maxWidth: height > 60 ? undefined : 240 }}>
      {before && one(before, t('works.before'))}
      {after && one(after, t('works.after'))}
    </div>
  );
}

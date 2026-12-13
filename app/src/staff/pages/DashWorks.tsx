// Works & budget dashboard (design/prototype/admin-dash-works.html): money received, spent and
// left, works by status, money per source, spending per month, what needs attention and spending
// per kind of work.
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CalendarClock, Clock, Hammer, ImageOff, IndianRupee, PiggyBank, Wallet } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle } from '../../lib/hooks';
import { currentFY, longDate, monthShort, num, recentFYs, shortDate } from '../../lib/format';
import { can, canWorksDash, useMe } from '../auth';
import { useL } from '../l';
import { Loading, NoPermission } from '../ui';
import DashTabs from '../DashTabs';
import { ColChart, HBars, Tile } from '../charts';
import { fundNote, fundShort, fundText, kindText, lakh1 } from '../works';
import { useWorksDash, type Alert } from '../dashWorks';

export default function DashWorks() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('कार्य व बजट — डैशबोर्ड', 'Works & budget dashboard'));
  if (!canWorksDash(me)) return <NoPermission />;
  return <Works />;
}

type D = ReturnType<typeof useWorksDash>;

/** The four numbers, shared with the summary page. */
export function MoneyTiles({ d, fy }: { d: D; fy: string }) {
  const L = useL();
  const { lang } = useLang();
  const t = d.totals;
  const pct = t.received ? Math.round((t.spent / t.received) * 100) : 0;
  const end = new Date(Number(fy.slice(0, 4)) + 1, 2, 31);
  return (
    <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="dw-stats">
      <Tile icon={<IndianRupee />} label={L('प्राप्त राशि', 'Received')} value={`₹${lakh1(t.received)}`} unit={L('लाख', 'lakh')} v={t.received}
        delta={L(`${t.rows.filter((r) => r.received).length} स्रोतों से`, `from ${t.rows.filter((r) => r.received).length} sources`)} />
      <Tile icon={<Wallet />} label={L('खर्च', 'Spent')} value={`₹${lakh1(t.spent)}`} unit={L('लाख', 'lakh')} v={t.spent} progress={pct}
        delta={L(`प्राप्त का ${pct}%`, `${pct}% of received`)} />
      <Tile icon={<PiggyBank />} label={L('बाकी', 'Left')} value={`₹${lakh1(t.balance)}`} unit={L('लाख', 'lakh')} v={t.balance}
        delta={d.current ? L(`${longDate(end, lang)} तक खर्च करना है`, `to be spent by ${longDate(end, lang)}`) : L(`वर्ष ${fy} का`, `of year ${fy}`)} />
      <Tile icon={<Hammer />} label={L('कार्य', 'Works')} value={num(d.works.length)} v={d.works.length} to={`/staff/works${fy === currentFY() ? '' : `?fy=${fy}`}`}
        delta={L(`${d.done} पूर्ण · ${d.ongoing} प्रगति पर · ${d.planned} स्वीकृत`, `${d.done} done · ${d.ongoing} ongoing · ${d.planned} sanctioned`)} />
    </section>
  );
}

/** Spending per month of the financial year (₹ lakh). */
export function MoneyMonths({ d, fy, other }: { d: D; fy: string; other: boolean }) {
  const L = useL();
  const { lang } = useLang();
  const last = d.monthly.length - 1;
  const first = d.monthly[0] ? new Date(d.monthly[0].start) : null;
  const lastD = last >= 0 ? new Date(d.monthly[last].start) : null;
  const long = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' });
  const short = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long' });
  const value = (m: D['monthly'][number]) => m.works + (other ? m.other : 0);
  const peak = d.monthly.reduce((b, m, i) => (value(m) > value(d.monthly[b] ?? m) ? i : b), 0);
  return (
    <div className="card">
      <div className="bold">{L('हर माह खर्च', 'Spending each month')}</div>
      <div className="subtle" style={{ marginBottom: 10 }}>
        {L('₹ लाख', '₹ lakh')}{first && lastD ? ` · ${short.format(first)}–${long.format(lastD)}` : ` · ${fy}`}
        {!other && ` · ${L('केवल कार्यों के भुगतान', 'work payments only')}`}
      </div>
      {!d.monthlyReady ? <div className="skel" style={{ height: 170 }} /> : (
        <ColChart id="dw-months" label={L('हर माह खर्च', 'Spending each month')} hi={peak} fmt={(n) => lakh1(n)}
          items={d.monthly.map((m) => ({ label: monthShort(new Date(m.start), lang), value: value(m), title: `${monthShort(new Date(m.start), lang)}: ₹${lakh1(value(m))} ${L('लाख', 'lakh')}` }))} />
      )}
    </div>
  );
}

/** Spending per kind of work (₹ lakh). */
export function MoneyKinds({ d }: { d: D }) {
  const L = useL();
  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 12 }}><div className="bold">{L('खर्च किस काम पर', 'Spending by kind of work')}</div><span className="subtle">{L('₹ लाख', '₹ lakh')}</span></div>
      <HBars id="dw-kinds" fmt={(n) => lakh1(n)} rows={d.byKind.map((r) => ({ key: r.k, label: kindText(r.k, L), value: r.amount, title: `${kindText(r.k, L)}: ₹${lakh1(r.amount)} ${L('लाख', 'lakh')}` }))}
        empty={L('अभी कोई भुगतान नहीं।', 'No payments yet.')} />
    </div>
  );
}

function AlertRow({ a }: { a: Alert }) {
  const L = useL();
  const { lang } = useLang();
  const row = (icon: ReactNode, tone: string, title: string, sub: string, to?: string) => {
    const body = <><span className={`ico sm ${tone}`}>{icon}</span><div style={{ flex: 1, minWidth: 0 }}><div className="small semi">{title}</div><div className="xs muted">{sub}</div></div></>;
    return to
      ? <Link className="row att" to={to} data-k={a.k} style={{ gap: 12, color: 'inherit', alignItems: 'flex-start' }}>{body}</Link>
      : <div className="row att" data-k={a.k} style={{ gap: 12, alignItems: 'flex-start' }}>{body}</div>;
  };
  switch (a.k) {
    case 'late': return row(<CalendarClock />, 'red', a.w.title.hi,
      L(`${shortDate(a.w.endDate, lang)} तक पूरा होना था · अभी ${a.pct}%`, `due ${shortDate(a.w.endDate, lang)} · now ${a.pct}%`), `/staff/works/${a.w.id}`);
    case 'lapse': return row(<PiggyBank />, 'gold', L(`${fundText(a.f, L)} का ₹${lakh1(a.left)} लाख बाकी`, `₹${lakh1(a.left)} lakh of ${fundText(a.f, L)} unspent`),
      L('मार्च तक खर्च न हुआ तो लौट सकता है', 'may lapse if not spent by March'), '/staff/budget');
    case 'idle': return row(<Clock />, 'gold', a.w.title.hi,
      L(`स्वीकृत ${a.days} दिन पहले · काम शुरू नहीं`, `sanctioned ${a.days} days ago · not started`), `/staff/works/${a.w.id}`);
    case 'photo': return row(<ImageOff />, '', L(`${a.works.length} पूर्ण कार्यों की "बाद" फोटो नहीं`, `${a.works.length} finished works have no "after" photo`),
      `${L('ग्रामवासियों को दिखेगी', 'villagers will see it')}: ${a.works.slice(0, 3).map((w) => w.title.hi).join(', ')}${a.works.length > 3 ? '…' : ''}`,
      a.works.length === 1 ? `/staff/works/${a.works[0].id}/edit#photos` : '/staff/works');
  }
}

function Works() {
  const L = useL();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const years = recentFYs(3);
  const fy = years.includes(params.get('fy') ?? '') ? params.get('fy')! : currentFY();
  const other = can(me, 'budget.manage');
  const d = useWorksDash(fy, other);
  const t = d.totals;

  return (
    <>
      <DashTabs />
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="chips" id="dw-fy">
          {years.map((y) => <button key={y} className={`chip${fy === y ? ' on' : ''}`} onClick={() => setParams(y === currentFY() ? {} : { fy: y }, { replace: true })}>{y}</button>)}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {other && <Link className="btn btn-outline btn-sm" to={`/staff/budget${fy === currentFY() ? '' : `?fy=${fy}`}`}><IndianRupee />{L('बजट', 'Budget')}</Link>}
          <Link className="btn btn-outline btn-sm" to={`/staff/works${fy === currentFY() ? '' : `?fy=${fy}`}`}><Hammer />{L('सभी कार्य', 'All works')}</Link>
        </div>
      </div>

      {d.loading ? <Loading /> : (
        <>
          <MoneyTiles d={d} fy={fy} />
          <section className="dash2" style={{ marginBottom: 20 }}>
            <div className="card">
              <div className="bold" style={{ marginBottom: 12 }}>{L('स्रोत अनुसार', 'By source')}</div>
              {t.rows.length ? (
                <div className="table-wrap">
                  <table className="table" id="dw-sources">
                    <thead><tr><th>{L('स्रोत', 'Source')}</th><th className="num">{L('प्राप्त', 'Received')}</th><th className="num">{L('खर्च', 'Spent')}</th><th className="num">{L('बाकी', 'Left')}</th><th>{L('उपयोग', 'Used')}</th></tr></thead>
                    <tbody>
                      {t.rows.map((r) => {
                        const pct = r.received ? Math.round((r.spent / r.received) * 100) : 0;
                        return (
                          <tr key={r.f} data-f={r.f}>
                            <td><div className="semi"><span className="src-long">{fundText(r.f, L)}</span><span className="src-short">{fundShort(r.f, L)}</span></div>{fundNote(r.f, L) && <div className="xs muted src-note">{fundNote(r.f, L)}</div>}</td>
                            <td className="num">{lakh1(r.received)}</td><td className="num">{lakh1(r.spent)}</td><td className="num">{lakh1(r.received - r.spent)}</td>
                            <td><div className="pg"><div className="progress"><i style={{ width: `${Math.min(100, pct)}%` }} /></div><span className="xs bold">{pct}%</span></div></td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot><tr className="bold">
                      <td>{L('कुल (₹ लाख)', 'Total (₹ lakh)')}</td><td className="num">{lakh1(t.received)}</td><td className="num">{lakh1(t.spent)}</td><td className="num">{lakh1(t.balance)}</td>
                      <td>{t.received ? Math.round((t.spent / t.received) * 100) : 0}%</td>
                    </tr></tfoot>
                  </table>
                </div>
              ) : <div className="subtle">{L('इस वर्ष अभी कोई राशि दर्ज नहीं।', 'No money recorded for this year yet.')}</div>}
            </div>
            <div className="card" id="dw-alerts">
              <div className="bold" style={{ marginBottom: 12 }}>{L('ध्यान दें', 'Needs attention')}</div>
              {d.alerts.length ? <div className="stack att-list" style={{ gap: 14 }}>{d.alerts.map((a, i) => <AlertRow key={i} a={a} />)}</div>
                : <div className="subtle small">{L('अभी सब ठीक है।', 'Nothing needs attention now.')}</div>}
            </div>
          </section>
          <section className="dash2">
            <MoneyMonths d={d} fy={fy} other={other} />
            <MoneyKinds d={d} />
          </section>
        </>
      )}
    </>
  );
}

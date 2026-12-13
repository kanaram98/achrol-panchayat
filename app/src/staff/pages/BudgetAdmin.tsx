// Budget (design/prototype/admin-budget.html): money by source, instalments received and other
// spending for one financial year. Work payments come in by themselves (addWorkPayment); here staff
// with budget.manage add receipts and other spending. Removing an entry is the Pradhan's alone.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Download, ExternalLink, Hammer, IndianRupee, KeyRound, Plus, Receipt as ReceiptIcon, Wallet, X } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { usePageTitle, useToast } from '../../lib/hooks';
import { currentFY, recentFYs, shortDate } from '../../lib/format';
import { downloadCsv } from '../../lib/share';
import { addBudgetEntry, reasonOf, removeBudgetEntry, saveBudgetSettings } from '../../lib/callables';
import { Sheet } from '../../components/ui';
import { can, isPradhan, useMe } from '../auth';
import { useL } from '../l';
import { ConfirmSheet, Loading, NoPermission } from '../ui';
import { dateInput } from '../util';
import type { BudgetHead, Fund } from '../../types';
import {
  budgetTotals, fundNote, fundShort, fundText, FUNDS, headShort, headText, HEADS, lakh1, lakh2, useAllWorks, useLedger, useStaffBudget,
  type Expense, type Receipt,
} from '../works';

export default function BudgetAdmin() {
  const L = useL();
  const me = useMe();
  usePageTitle(L('बजट', 'Budget'));
  if (!can(me, 'budget.manage')) return <NoPermission />;
  return <Page />;
}

type Removing = { kind: 'receipt'; e: Receipt } | { kind: 'expense'; e: Expense } | null;

function Page() {
  const L = useL();
  const { lang } = useLang();
  const me = useMe();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const fy = params.get('fy') ?? currentFY();
  const budget = useStaffBudget(fy);
  const ledger = useLedger(fy).data;
  const works = useAllWorks(fy).data;
  const [expOpen, setExpOpen] = useState(false);
  const [removing, setRemoving] = useState<Removing>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pradhan = isPradhan(me);

  const b = budget.data;
  const t = budgetTotals(b);
  const spentPct = t.received ? Math.round((t.spent / t.received) * 100) : 0;
  const receipts = (ledger?.receipts ?? []).slice().sort((x, y) => y.at - x.at);
  const expenses = (ledger?.expenses ?? []).slice().sort((x, y) => y.at - x.at);
  const heads = HEADS.map((h) => ({ h, n: b?.other?.[h] ?? 0 })).filter((x) => x.n).sort((x, y) => y.n - x.n);
  const headMax = Math.max(1, ...heads.map((x) => x.n));

  function csv() {
    downloadCsv(`bajat-${fy}.csv`, [
      [L('प्रकार', 'Type'), L('तारीख़', 'Date'), L('स्रोत', 'Source'), L('मद / कार्य', 'Head / work'), L('किसे', 'Paid to'), L('विवरण', 'Note'), L('राशि (₹)', 'Amount (₹)')],
      ...receipts.map((r) => [L('प्राप्त', 'Received'), dateInput(new Date(r.at)), fundText(r.fund, L), '', '', r.note ?? '', r.amount]),
      ...expenses.map((e) => [L('अन्य खर्च', 'Other spending'), dateInput(new Date(e.at)), fundText(e.fund, L), headText(e.head, L), e.payee ?? '', e.note ?? '', e.amount]),
      ...works.filter((w) => w.spentAmount).map((w) => [L('कार्य पर खर्च', 'Spent on work'), '', fundText(w.fund, L), w.title.hi, '', `${w.progress}%`, w.spentAmount]),
    ]);
  }
  async function remove(reason: string) {
    if (!removing) return;
    setBusy(true);
    setErr('');
    try {
      await removeBudgetEntry({ fy, kind: removing.kind, eid: removing.e.id, reason });
      toast(L('हटाया गया', 'Removed'));
      setRemoving(null);
    } catch {
      setErr(L('हटाया नहीं जा सका, फिर कोशिश करें', 'Could not remove, try again'));
    } finally {
      setBusy(false);
    }
  }
  const x = (onClick: () => void, label: string) => <button className="icon-btn sm" aria-label={label} onClick={onClick}><X /></button>;

  return (
    <>
      <div className="row-between wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="chips" id="bd-fy">
          {recentFYs(3).map((y) => <button key={y} className={`chip${fy === y ? ' on' : ''}`} onClick={() => setParams(y === currentFY() ? {} : { fy: y }, { replace: true })}>{y}</button>)}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn btn-outline btn-sm hide-m" href="/budget" target="_blank" rel="noreferrer"><ExternalLink />{L('ग्रामवासी पेज', 'Villager page')}</a>
          <button className="btn btn-outline btn-sm" onClick={csv} disabled={!receipts.length && !expenses.length} data-csv><Download />CSV</button>
        </div>
      </div>

      {budget.loading && !b ? <Loading /> : (
        <>
          <section className="grid g-2 d-g-4" style={{ marginBottom: 20 }} id="bd-stats">
            <div className="card stat"><div className="label"><IndianRupee />{L('प्राप्त', 'Received')}</div>
              <div className="num" data-v={t.received}>₹{lakh1(t.received)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="delta">{L(`${receipts.length} किस्तें · ${t.rows.filter((r) => r.received).length} स्रोत`, `${receipts.length} instalments · ${t.rows.filter((r) => r.received).length} sources`)}</div></div>
            <div className="card stat"><div className="label"><Hammer />{L('विकास कार्यों पर खर्च', 'Spent on works')}</div>
              <div className="num" data-v={t.works}>₹{lakh1(t.works)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="delta">{L('कार्यों की किस्तों से अपने-आप', 'from work payments, by itself')}</div></div>
            <div className="card stat"><div className="label"><ReceiptIcon />{L('अन्य खर्च', 'Other spending')}</div>
              <div className="num" data-v={t.other}>₹{lakh1(t.other)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="delta">{L('मानदेय, बिल, मरम्मत', 'honorarium, bills, repairs')}</div></div>
            <div className="card stat"><div className="label"><Wallet />{L('बाकी', 'Balance')}</div>
              <div className="num" data-v={t.balance}>₹{lakh1(t.balance)} <span className="small muted">{L('लाख', 'lakh')}</span></div>
              <div className="progress" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, spentPct)}%` }} /></div>
              <div className="delta">{L(`${spentPct}% खर्च हुआ`, `${spentPct}% spent`)}</div></div>
          </section>

          <div className="bd">
            <div className="stack-l">
              <section>
                <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('स्रोत अनुसार', 'By source')}</h2><span className="subtle">{L('₹ लाख', '₹ lakh')}</span></div>
                {t.rows.length ? (
                  <div className="table-wrap">
                    <table className="table" id="bd-sources">
                      <thead><tr><th>{L('स्रोत', 'Source')}</th><th className="num">{L('प्राप्त', 'Received')}</th><th className="num">{L('खर्च', 'Spent')}</th><th className="num">{L('बाकी', 'Left')}</th><th>{L('उपयोग', 'Used')}</th></tr></thead>
                      <tbody>
                        {t.rows.map((r) => {
                          const used = r.received ? Math.round((r.spent / r.received) * 100) : 0;
                          return (
                            <tr key={r.f} data-fund={r.f}>
                              <td className="semi">{fundText(r.f, L)}{fundNote(r.f, L) && <div className="xs muted">{fundNote(r.f, L)}</div>}</td>
                              <td className="num">{lakh1(r.received)}</td><td className="num">{lakh1(r.spent)}</td>
                              <td className={`num${r.received - r.spent < 0 ? ' late' : ''}`}>{lakh1(r.received - r.spent)}</td>
                              <td><div className="use"><div className="progress"><i style={{ width: `${Math.min(100, used)}%`, background: used > 100 ? 'var(--terracotta-600)' : undefined }} /></div><span className="xs semi">{used}%</span></div></td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot><tr><td>{L('कुल', 'Total')}</td><td className="num">{lakh1(t.received)}</td><td className="num">{lakh1(t.spent)}</td><td className="num">{lakh1(t.balance)}</td><td>{spentPct}%</td></tr></tfoot>
                    </table>
                  </div>
                ) : <div className="card subtle">{L('इस वर्ष अभी कोई राशि दर्ज नहीं।', 'Nothing recorded for this year yet.')}</div>}
              </section>

              <section>
                <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('प्राप्त राशि (किस्तें)', 'Money received (instalments)')}</h2><span className="subtle">{receipts.length}</span></div>
                {receipts.length ? (
                  <div className="table-wrap">
                    <table className="table" id="bd-receipts">
                      <thead><tr><th>{L('तारीख़', 'Date')}</th><th>{L('स्रोत', 'Source')}</th><th>{L('विवरण', 'Note')}</th><th className="num">{L('राशि', 'Amount')}</th>{pradhan && <th />}</tr></thead>
                      <tbody>
                        {receipts.map((r) => (
                          <tr key={r.id} data-id={r.id}>
                            <td style={{ whiteSpace: 'nowrap' }}>{shortDate(new Date(r.at), lang)}</td><td>{fundShort(r.fund, L)}</td><td className="small">{r.note ?? '—'}</td>
                            <td className="num">₹{lakh2(r.amount)} {L('लाख', 'lakh')}</td>
                            {pradhan && <td>{x(() => { setErr(''); setRemoving({ kind: 'receipt', e: r }); }, L('हटाएं', 'Remove'))}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="card subtle">{L('अभी कोई किस्त दर्ज नहीं।', 'No instalment recorded yet.')}</div>}
              </section>

              <section>
                <div className="section-title"><h2 style={{ fontSize: 18 }}>{L('अन्य खर्च', 'Other spending')}</h2><button className="btn btn-outline btn-sm" id="bd-add-exp" onClick={() => setExpOpen(true)}><Plus />{L('खर्च जोड़ें', 'Add spending')}</button></div>
                <div className="card" id="bd-heads">
                  {heads.length ? heads.map(({ h, n }) => (
                    <div key={h} className="meter-row" data-head={h} title={`${headText(h, L)}: ₹${lakh1(n)} ${L('लाख', 'lakh')}`}>
                      <span className="l">{headText(h, L)}</span><div className="progress"><i style={{ width: `${(n / headMax) * 100}%` }} /></div><span className="v">₹{lakh1(n)} {L('लाख', 'lakh')}</span>
                    </div>
                  )) : <div className="subtle small">{L('अभी कोई अन्य खर्च नहीं।', 'No other spending yet.')}</div>}
                  <div className="xs muted" style={{ marginTop: 8 }}>
                    {L(`विकास कार्यों का खर्च (₹${lakh1(t.works)} लाख) `, `Spending on works (₹${lakh1(t.works)} lakh) is counted from the `)}
                    <Link className="semi" style={{ color: 'var(--green-700)' }} to={`/staff/works${fy === currentFY() ? '' : `?fy=${fy}`}`}>{L('विकास कार्य', 'works')}</Link>
                    {L(' की किस्तों से गिना जाता है।', ' payments.')}
                  </div>
                </div>
                {expenses.length > 0 && (
                  <details className="card flat" style={{ marginTop: 12 }} id="bd-expenses">
                    <summary className="small semi" style={{ cursor: 'pointer' }}>{L(`सभी खर्च देखें (${expenses.length})`, `See all spending (${expenses.length})`)}</summary>
                    <div className="table-wrap" style={{ marginTop: 10 }}>
                      <table className="table">
                        <thead><tr><th>{L('तारीख़', 'Date')}</th><th>{L('मद', 'Head')}</th><th>{L('किसे', 'Paid to')}</th><th>{L('स्रोत', 'Source')}</th><th className="num">{L('राशि', 'Amount')}</th>{pradhan && <th />}</tr></thead>
                        <tbody>
                          {expenses.map((e) => (
                            <tr key={e.id} data-id={e.id}>
                              <td style={{ whiteSpace: 'nowrap' }}>{shortDate(new Date(e.at), lang)}</td><td>{headShort(e.head, L)}{e.note && <div className="xs muted">{e.note}</div>}</td>
                              <td className="small">{e.payee ?? '—'}</td><td className="small">{fundShort(e.fund, L)}</td><td className="num">₹{lakh2(e.amount)}</td>
                              {pradhan && <td>{x(() => { setErr(''); setRemoving({ kind: 'expense', e }); }, L('हटाएं', 'Remove'))}</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </section>
            </div>

            <aside className="stack-l">
              <EntryForm kind="receipt" fy={fy} />
              <Settings fy={fy} visible={b?.visible ?? true} days={b?.mgnregaPersonDays ?? null} key={`${fy}-${b?.visible}-${b?.mgnregaPersonDays}`} />
              {ledger?.log?.length ? (
                <div className="card" id="bd-log">
                  <div className="bold" style={{ marginBottom: 8 }}>{L('हाल के बदलाव', 'Recent changes')}</div>
                  <div className="stack" style={{ gap: 8 }}>
                    {ledger.log.slice(0, 5).map((e, i) => <div key={i} className="small">{e.text}<div className="xs muted">{shortDate(new Date(e.at), lang)} · {e.by}</div></div>)}
                  </div>
                </div>
              ) : null}
              <div className="xs muted row" style={{ gap: 4, padding: '0 4px' }}><KeyRound style={{ width: 14 }} />{L('"बजट" अनुमति वाले स्टाफ जोड़ सकते हैं · हटाना केवल प्रधान · हर बदलाव लॉग में', 'Staff with the "budget" permission can add · only the Pradhan removes · every change is logged')}</div>
            </aside>
          </div>
        </>
      )}

      <Sheet open={expOpen} onClose={() => setExpOpen(false)} label={L('खर्च जोड़ें', 'Add spending')}>
        <EntryForm kind="expense" fy={fy} onDone={() => setExpOpen(false)} />
      </Sheet>
      <ConfirmSheet open={!!removing} onClose={() => setRemoving(null)} title={L('यह प्रविष्टि हटाएं?', 'Remove this entry?')}
        text={removing ? `₹${lakh2(removing.e.amount)} ${L('लाख', 'lakh')} · ${fundText(removing.e.fund, L)}${removing.e.note ? ` · ${removing.e.note}` : ''}` : ''}
        confirmLabel={L('हटाएं', 'Remove')} danger needReason busy={busy} error={err} onConfirm={(r) => void remove(r)} />
    </>
  );
}

/** "Money received" (aside card) or "other spending" (in a sheet). */
function EntryForm({ kind, fy, onDone }: { kind: 'receipt' | 'expense'; fy: string; onDone?: () => void }) {
  const L = useL();
  const toast = useToast();
  const p = kind === 'receipt' ? 'br' : 'be';
  const [fund, setFund] = useState<Fund>(kind === 'receipt' ? 'fc15' : 'sfc');
  const [head, setHead] = useState<BudgetHead>('honorarium');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState(dateInput(new Date()));
  const [note, setNote] = useState('');
  const [payee, setPayee] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const n = Math.round(Number(amount.replace(/[,\s]/g, '')) || 0);

  async function save() {
    if (n < 1 || !day) { setErr(L('राशि और तारीख़ भरें', 'Fill in the amount and date')); return; }
    setBusy(true);
    setErr('');
    try {
      await addBudgetEntry({ fy, kind, entry: { at: new Date(`${day}T12:00`).getTime(), fund, amount: n, note: note.trim() || null, ...(kind === 'expense' ? { head, payee: payee.trim() || null } : {}) } });
      toast(kind === 'receipt' ? L('प्राप्त राशि जुड़ गई', 'Money received added') : L('खर्च जुड़ गया', 'Spending added'));
      setAmount(''); setNote(''); setPayee('');
      onDone?.();
    } catch (e) {
      setErr(reasonOf(e) === 'permission-denied' ? L('आपको यह अनुमति नहीं है', 'You are not allowed to do this') : L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }

  const body = (
    <>
      <div className="bold" style={{ marginBottom: 12, fontSize: kind === 'expense' ? 20 : undefined }}>{kind === 'receipt' ? L('राशि प्राप्त हुई — जोड़ें', 'Money received: add') : L('अन्य खर्च जोड़ें', 'Add other spending')}</div>
      {kind === 'expense' && (
        <div className="field">
          <label className="lbl small" htmlFor={`${p}-head`}>{L('मद', 'Head')}</label>
          <select id={`${p}-head`} className="input" value={head} onChange={(e) => setHead(e.target.value as BudgetHead)}>{HEADS.map((h) => <option key={h} value={h}>{headText(h, L)}</option>)}</select>
        </div>
      )}
      <div className="field">
        <label className="lbl small" htmlFor={`${p}-fund`}>{kind === 'receipt' ? L('स्रोत', 'Source') : L('किस फंड से', 'From which fund')}</label>
        <select id={`${p}-fund`} className="input" value={fund} onChange={(e) => setFund(e.target.value as Fund)}>{FUNDS.map((f) => <option key={f} value={f}>{fundText(f, L)}</option>)}</select>
      </div>
      <div className="field">
        <label className="lbl small" htmlFor={`${p}-amount`}>{L('राशि (₹)', 'Amount (₹)')}</label>
        <input id={`${p}-amount`} className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={L('जैसे 7,25,000', 'e.g. 7,25,000')} />
        {n >= 100000 && <div className="hint">₹{lakh2(n)} {L('लाख', 'lakh')}</div>}
      </div>
      <div className="field">
        <label className="lbl small" htmlFor={`${p}-day`}>{L('तारीख़', 'Date')}</label>
        <input id={`${p}-day`} className="input" type="date" value={day} max={dateInput(new Date())} onChange={(e) => setDay(e.target.value)} />
      </div>
      {kind === 'expense' && (
        <div className="field">
          <label className="lbl small" htmlFor={`${p}-payee`}>{L('किसे', 'Paid to')}</label>
          <input id={`${p}-payee`} className="input" maxLength={80} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder={L('जैसे सफाई कर्मी (4)', 'e.g. cleaning staff (4)')} />
          <div className="hint">{L('नाम ग्रामवासियों को नहीं दिखते', 'Villagers do not see names')}</div>
        </div>
      )}
      <div className="field">
        <label className="lbl small" htmlFor={`${p}-note`}>{L('विवरण', 'Note')}</label>
        <input id={`${p}-note`} className="input" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'receipt' ? L('जैसे दूसरी किस्त', 'e.g. second instalment') : L('जैसे अक्टूबर–दिसंबर', 'e.g. October–December')} />
      </div>
      {err && <p className="err-text" role="alert">{err}</p>}
      <div className={kind === 'expense' ? 'grid g-2 tight' : undefined} style={{ gap: 10, marginTop: 16 }}>
        {kind === 'expense' && <button type="button" className="btn btn-outline" onClick={onDone} disabled={busy}>{L('रद्द करें', 'Cancel')}</button>}
        <button type="submit" className={`btn btn-primary${kind === 'receipt' ? ' btn-block' : ''}`} id={`${p}-save`} disabled={busy}>{L('जोड़ें', 'Add')}</button>
      </div>
    </>
  );
  return kind === 'receipt'
    ? <form className="card" id="bd-receipt-form" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>{body}</form>
    : <form onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>{body}</form>;
}

/** Show the year's budget to villagers; MGNREGA person-days. */
function Settings({ fy, visible, days }: { fy: string; visible: boolean; days: number | null }) {
  const L = useL();
  const toast = useToast();
  const [d, setD] = useState(days == null ? '' : String(days));
  const [busy, setBusy] = useState(false);
  async function save(v: boolean, personDays: string) {
    setBusy(true);
    try {
      await saveBudgetSettings({ fy, visible: v, mgnregaPersonDays: personDays.trim() ? Math.max(0, Math.round(Number(personDays)) || 0) : null });
      toast(L('सेव हुआ', 'Saved'));
    } catch {
      toast(L('सेव नहीं हुआ, फिर कोशिश करें', 'Could not save, try again'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="card" id="bd-settings">
      <div className="row-between" style={{ gap: 12 }}>
        <div><div className="small semi">{L('ग्रामवासियों को दिखाएं', 'Show to villagers')}</div><div className="xs muted">{L('स्रोत, कुल खर्च, काम अनुसार खर्च', 'sources, total spent, spending by work')}</div></div>
        <button className={`toggle${visible ? ' on' : ''}`} id="bd-visible" role="switch" aria-checked={visible} aria-label={L('ग्रामवासियों को दिखाएं', 'Show to villagers')} disabled={busy} onClick={() => void save(!visible, d)} />
      </div>
      <div className="xs muted" style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line-2)' }}>
        {L('किस्तों की तारीख़ें और मानदेय पाने वालों के नाम ग्रामवासियों को नहीं दिखते।', 'Villagers do not see instalment dates or the names of people paid.')}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label className="lbl small" htmlFor="bd-days">{L('मनरेगा मानव दिवस (इस वर्ष)', 'MGNREGA person-days (this year)')}</label>
        <div className="row" style={{ gap: 8 }}>
          <input id="bd-days" className="input" inputMode="numeric" value={d} onChange={(e) => setD(e.target.value.replace(/\D/g, ''))} placeholder="11240" />
          <button className="btn btn-outline btn-sm" disabled={busy || d === (days == null ? '' : String(days))} onClick={() => void save(visible, d)}>{L('सेव', 'Save')}</button>
        </div>
      </div>
    </div>
  );
}

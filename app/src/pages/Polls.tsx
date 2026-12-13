import { useState } from 'react';
import { ChartBar, CheckCheck, CircleCheck, Lightbulb, Loader, Send, Vote } from 'lucide-react';
import { httpsCallable, FunctionsError } from 'firebase/functions';
import { useLang } from '../lib/i18n';
import { functions } from '../lib/firebase';
import { usePollResults, usePolls } from '../lib/data';
import { longDate } from '../lib/format';
import { deviceKey } from '../lib/share';
import { useLocalState, useOnline, usePageTitle, useToast } from '../lib/hooks';
import { DummyNote, Empty, LoadError, PageHead, SectionTitle, Skeleton } from '../components/ui';
import type { Poll, PollResults } from '../types';

const vote = httpsCallable<{ pollId: string; optionId: string; deviceKey: string }, PollResults>(functions, 'votePoll');

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

function ResultBars({ poll, results, mine }: { poll: Poll; results: PollResults | null; mine?: string }) {
  const { tr } = useLang();
  const total = results?.total ?? 0;
  return (
    <div>
      {poll.options.map((o) => {
        const p = pct(results?.counts[o.id] ?? 0, total);
        return (
          <div key={o.id} className={`poll-opt${mine === o.id ? ' mine' : ''}`}>
            <span className="fillbg" style={{ width: `${p}%` }} />
            <div className="in">
              <span className="row" style={{ gap: 8 }}>{mine === o.id && <CircleCheck style={{ color: 'var(--green-700)' }} />}{tr(o.label)}</span>
              <span>{p}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function OpenPoll({ poll, mine, onVoted }: { poll: Poll; mine: string | undefined; onVoted: (optionId: string) => void }) {
  const { t, tr, lang } = useLang();
  const toast = useToast();
  const online = useOnline();
  const results = usePollResults(poll.id).data;
  const [choice, setChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const voted = mine !== undefined;

  async function submit() {
    if (!choice) return;
    setBusy(true);
    try {
      await vote({ pollId: poll.id, optionId: choice, deviceKey: deviceKey() });
      onVoted(choice);
      toast(t('polls.thanks'));
    } catch (e) {
      const reason = (e instanceof FunctionsError && (e.details as { reason?: string } | undefined)?.reason) || '';
      if (reason === 'already-voted') { onVoted(''); toast(t('polls.already')); }
      else if (reason === 'poll-closed') toast(t('polls.closedNow'));
      else toast(t('polls.failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-l">
      <div className="row-between wrap" style={{ gap: 8 }}>
        <span className="tag"><Vote />{t('polls.open')}</span>
        {poll.closesAt && <span className="subtle">{t('polls.until', { date: longDate(poll.closesAt, lang) })}</span>}
      </div>
      <h2 style={{ fontSize: 20, marginTop: 10 }}>{tr(poll.question)}</h2>
      {voted && results && <p className="subtle" style={{ marginTop: 2 }}>{t('polls.votes', { n: results.total })}</p>}

      <div style={{ marginTop: 16 }} role={voted ? undefined : 'radiogroup'} aria-label={tr(poll.question)}>
        {voted ? <ResultBars poll={poll} results={results} mine={mine} /> : poll.options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className="poll-opt" onClick={() => setChoice(o.id)}
            style={choice === o.id ? { borderColor: 'var(--green-600)' } : undefined}>
            <div className="in" style={{ justifyContent: 'flex-start' }}><span className={`radio${choice === o.id ? ' on' : ''}`} />{tr(o.label)}</div>
          </button>
        ))}
      </div>

      {voted ? (
        <div className="row small" style={{ marginTop: 14, color: 'var(--green-700)' }}><CheckCheck /><span className="semi">{t('polls.youVoted')}</span></div>
      ) : (
        <>
          <button className="btn btn-primary" style={{ marginTop: 16 }} disabled={!choice || busy || !online} onClick={submit}>
            {busy ? <Loader className="spin" /> : <Send />}{t('polls.vote')}
          </button>
          {!online && <p className="subtle xs" style={{ marginTop: 8 }}>{t('polls.needInternet')}</p>}
        </>
      )}
    </section>
  );
}

function PastPoll({ poll }: { poll: Poll }) {
  const { t, tr } = useLang();
  const results = usePollResults(poll.id).data;
  const top = results && poll.options.reduce<{ label: string; n: number } | null>((best, o) => {
    const n = results.counts[o.id] ?? 0;
    return !best || n > best.n ? { label: tr(o.label), n } : best;
  }, null);
  return (
    <div className="li">
      <span className="ico sm"><ChartBar /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="title">{tr(poll.question)}</div>
        <div className="meta">
          {top && results && <span>{t('polls.result', { label: top.label, pct: pct(top.n, results.total) })}</span>}
          {results && <span>{t('polls.votes', { n: results.total })}</span>}
        </div>
        {poll.outcome && <p className="subtle small" style={{ marginTop: 4 }}>{tr(poll.outcome)}</p>}
      </div>
      {poll.outcomeStatus === 'done' && <span className="badge st-done"><CircleCheck />{t('polls.outcome.done')}</span>}
      {poll.outcomeStatus === 'progress' && <span className="badge st-progress"><Loader />{t('polls.outcome.progress')}</span>}
    </div>
  );
}

export default function Polls() {
  const { t } = useLang();
  usePageTitle(t('polls.title'));
  const { data, loading, error } = usePolls();
  const [mine, setMine] = useLocalState<Record<string, string>>('achrol.votes', {});
  const open = data.filter((p) => p.status === 'open');
  const closed = data.filter((p) => p.status === 'closed');

  return (
    <>
      <PageHead title={t('polls.title')} sub={t('polls.sub')} />
      {error && <LoadError />}
      <div className="split">
        <div className="stack-l">
          {loading && !data.length ? <Skeleton h={220} count={2} /> : open.length === 0 ? <Empty icon={<Vote />} text={t('polls.noneOpen')} /> : open.map((p) => (
            <OpenPoll key={p.id} poll={p} mine={mine[p.id]} onVoted={(o) => setMine({ ...mine, [p.id]: o })} />
          ))}
          <p className="subtle xs">{t('polls.note')}</p>

          {closed.length > 0 && (
            <section>
              <SectionTitle title={t('polls.past')} />
              <div className="list">{closed.map((p) => <PastPoll key={p.id} poll={p} />)}</div>
            </section>
          )}
          <DummyNote>{t('polls.dummy')}</DummyNote>
        </div>

        <aside className="stack-l sticky" style={{ marginTop: 24 }}>
          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <span className="ico gold"><Lightbulb /></span>
              <div><div className="bold">{t('polls.suggestTitle')}</div><div className="subtle">{t('polls.suggestSub')}</div></div>
            </div>
            <p className="small muted">{t('polls.suggestSoon')}</p>
          </div>
        </aside>
      </div>
    </>
  );
}

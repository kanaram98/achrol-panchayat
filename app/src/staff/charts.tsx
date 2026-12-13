// Small chart pieces shared by the dashboards and the summary page: a KPI tile, a column chart
// (one bar per month or ward) and labelled horizontal bars. Single hue; the highlighted mark is a
// darker shade; values and labels stay in the text inks.
import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function Tile({ icon, label, value, unit, delta, to, warn, progress, id, v }: {
  icon: ReactNode; label: string; value: ReactNode; unit?: string; delta?: ReactNode; to?: string; warn?: boolean;
  progress?: number; id?: string; v?: number;
}) {
  const body = (
    <>
      <div className="label">{icon}{label}</div>
      <div className="num" data-v={v} style={warn ? { color: 'var(--terracotta-600)' } : undefined}>{value}{unit && <span className="small muted"> {unit}</span>}</div>
      {progress != null && (
        <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
      )}
      {delta != null && <div className="delta">{delta}</div>}
    </>
  );
  const style = warn ? { borderColor: '#f0c4b6' } : undefined;
  return to
    ? <Link className="card stat card-link" to={to} style={{ display: 'block', ...style }} id={id}>{body}</Link>
    : <div className="card stat" style={style} id={id}>{body}</div>;
}

export interface Col { label: string; value: number; title: string }

/** Vertical bars with two dashed guide lines; `hi` marks one bar (the current month, the biggest ward…). */
export function ColChart({ items, hi, fmt = (n) => String(n), height = 150, label, id }: {
  items: Col[]; hi?: number; fmt?: (n: number) => string; height?: number; label: string; id?: string;
}) {
  const max = Math.max(...items.map((c) => c.value), 0);
  const top = max > 0 ? niceTop(max) : 1;
  const guides = [top / 2, top];
  return (
    <div id={id}>
      <div className="cols" style={{ height: height + 20 }} role="img" aria-label={`${label}: ${items.map((c) => c.title).join(', ')}`}>
        {max > 0 && guides.map((g) => (
          <span key={g} className="gridline" style={{ bottom: (g / top) * height }}><span className="ylab">{fmt(g)}</span></span>
        ))}
        {items.map((c, i) => (
          <div key={i} className={`c${i === hi && c.value ? ' hi' : ''}`} title={c.title} data-v={c.value}>
            <span className="val">{i === hi && c.value ? fmt(c.value) : ''}</span>
            <i style={{ height: c.value ? Math.max(4, (c.value / top) * height) : 0 }} />
          </div>
        ))}
      </div>
      <div className="cols-x">{items.map((c, i) => <span key={i}>{c.label}</span>)}</div>
    </div>
  );
}

/** A round number at or just above n, so the guide lines read well (7.8 → 8, 53 → 60). */
function niceTop(n: number): number {
  const p = 10 ** Math.floor(Math.log10(n));
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  return (steps.find((s) => s * p >= n) ?? 10) * p;
}

export interface Bar { key: string; label: string; value: number; title?: string; to?: string }

/** Labelled horizontal bars, biggest first is up to the caller; the first bar is the darker shade. */
export function HBars({ rows, fmt = (n) => String(n), lw = 110, id, empty }: {
  rows: Bar[]; fmt?: (n: number) => string; lw?: number; id?: string; empty?: string;
}) {
  if (!rows.length) return <div className="subtle" id={id}>{empty ?? '—'}</div>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="bars" id={id}>
      {rows.map((r, i) => (
        <div key={r.key} className="bar-row" style={{ gridTemplateColumns: `${lw}px 1fr 44px` }} title={r.title ?? `${r.label}: ${fmt(r.value)}`} data-k={r.key}>
          {r.to
            ? <Link className="lbl" to={r.to} style={{ overflow: 'hidden', textOverflow: 'ellipsis', color: 'inherit' }}>{r.label}</Link>
            : <span className="lbl" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label}</span>}
          <span className="track"><span className={`fill${i === 0 ? ' hi' : ''}`} style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="v">{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Section heading on the summary page, with a link to the full dashboard. */
export function SectionHead({ icon, title, to, more }: { icon: ReactNode; title: string; to: string; more: string }) {
  return (
    <div className="section-title" style={{ marginTop: 8 }}>
      <h2 style={{ fontSize: 18 }} className="row"><span className="ico sm">{icon}</span>{title}</h2>
      <Link to={to}>{more} →</Link>
    </div>
  );
}

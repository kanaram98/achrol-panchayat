// The content form engine: draws any field from schema.ts and reports changes upward.
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Camera, Plus, Trash2 } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { publicFileUrl } from '../../lib/firebase';
import { shrinkPhoto, squarePhoto } from '../../lib/image';
import { Icon, ICONS } from '../../components/Icon';
import type { I18n } from '../../types';
import { upload } from '../fb';
import type { LFn } from '../l';
import { dateInput } from '../util';
import type { Field, Opt, Rec } from './schema';

export interface Ctx {
  L: LFn;
  /** Show the English inputs. */
  en: boolean;
  docId: string;
  isNew: boolean;
  wardCount: number;
  /** Paths of fields that failed the check. */
  bad: Set<string>;
  onError: (msg: string) => void;
  setBusy: (b: boolean) => void;
}

// ---------- paths ("photos.before") ----------
export function getPath(o: Rec, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Rec)[k] : undefined), o);
}
export function setPath(o: Rec, path: string, value: unknown): Rec {
  const [k, ...rest] = path.split('.');
  if (!rest.length) return { ...o, [k]: value };
  return { ...o, [k]: setPath(((o[k] as Rec) ?? {}), rest.join('.'), value) };
}

const lbl = (f: { label: [string, string] }, L: LFn) => L(f.label[0], f.label[1]);
const DAYS: [string, string][] = [['रवि', 'Sun'], ['सोम', 'Mon'], ['मंगल', 'Tue'], ['बुध', 'Wed'], ['गुरु', 'Thu'], ['शुक्र', 'Fri'], ['शनि', 'Sat']];

/** A blank value for a new list row. */
export function blankOf(fields: Field[]): Rec {
  const r: Rec = {};
  for (const f of fields) {
    if (f.type === 'heading') continue;
    r[f.k] = f.type === 'i18n' ? { hi: '' } : f.type === 'icon' ? 'house' : f.type === 'money' || f.type === 'number' ? null : f.type === 'bool' ? false : '';
  }
  return r;
}

export function FieldList({ fields, value, onChange, ctx, prefix = '' }: { fields: Field[]; value: Rec; onChange: (v: Rec) => void; ctx: Ctx; prefix?: string }) {
  return (
    <div className="cf-grid">
      {fields.map((f, i) => f.type === 'heading'
        ? <div key={`h${i}`} className="form-sec cf-full">{lbl(f, ctx.L)}</div>
        : (
          <div key={f.k} className={f.half ? '' : 'cf-full'}>
            <One f={f} value={getPath(value, f.k)} onChange={(v) => onChange(setPath(value, f.k, v))} ctx={ctx} path={prefix + f.k} />
          </div>
        ))}
    </div>
  );
}

function One({ f, value, onChange, ctx, path }: { f: Exclude<Field, { type: 'heading' }>; value: unknown; onChange: (v: unknown) => void; ctx: Ctx; path: string }) {
  const { L } = ctx;
  const id = `cf-${path.replace(/\W/g, '-')}`;
  const bad = ctx.bad.has(path) || undefined;
  const head = (
    <label className="lbl" htmlFor={id}>
      {lbl(f, L)} {f.req && <span className="req">*</span>}
      {f.type === 'i18n' && f.optional && <span className="xs muted" style={{ fontWeight: 500 }}> {L('(वैकल्पिक)', '(optional)')}</span>}
    </label>
  );
  const hint = f.hint && <div className="hint">{L(f.hint[0], f.hint[1])}</div>;

  switch (f.type) {
    case 'i18n': {
      const v = (value as I18n | null) ?? { hi: '' };
      const Tag = f.multiline ? 'textarea' : 'input';
      return (
        <div className="field" style={{ margin: 0 }}>
          {head}
          <Tag id={id} className="input" style={f.multiline ? { minHeight: 90, lineHeight: 1.6 } : undefined} maxLength={f.max} value={v.hi} aria-invalid={bad}
            onChange={(e) => onChange({ ...v, hi: e.target.value })} />
          {ctx.en && (
            <Tag className="input" style={{ marginTop: 6, ...(f.multiline ? { minHeight: 70 } : {}) }} maxLength={f.max} value={v.en ?? ''} lang="en"
              aria-label={`${lbl(f, L)} (English)`} placeholder="English" onChange={(e) => onChange({ ...v, en: e.target.value })} />
          )}
          {hint}
        </div>
      );
    }
    case 'text': case 'url': case 'phone': case 'email': case 'time': {
      const Tag = f.multiline ? 'textarea' : 'input';
      const type = f.type === 'text' ? 'text' : f.type === 'phone' ? 'tel' : f.type;
      return (
        <div className="field" style={{ margin: 0 }}>
          {head}
          <Tag id={id} className="input" type={f.multiline ? undefined : type} maxLength={f.max} value={String(value ?? '')} aria-invalid={bad}
            style={f.multiline ? { minHeight: 70, lineHeight: 1.6 } : undefined} onChange={(e) => onChange(e.target.value)} />
          {hint}
        </div>
      );
    }
    case 'number': case 'money':
      return (
        <div className="field" style={{ margin: 0 }}>
          {head}
          <NumberInput id={id} value={value as number | null} onChange={onChange} min={f.min} max={f.max} bad={bad} />
          {f.type === 'money' && Number(value) > 0 && <div className="hint">= ₹{(Number(value) / 100000).toFixed(2)} {L('लाख', 'lakh')}</div>}
          {hint}
        </div>
      );
    case 'range':
      return (
        <div className="field" style={{ margin: 0 }}>
          <div className="row-between">{head}<b>{Number(value ?? 0)}%</b></div>
          <input id={id} className="range" type="range" min={0} max={100} step={5} value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%' }} />
        </div>
      );
    case 'select': {
      const opts: Opt[] = typeof f.options === 'function' ? f.options() : f.options;
      const cur = String(value ?? '');
      return (
        <div className="field" style={{ margin: 0 }}>
          {head}
          <select id={id} className="input" value={cur} onChange={(e) => onChange(f.numeric ? Number(e.target.value) : e.target.value)}>
            {!opts.some((o) => o.v === cur) && cur && <option value={cur}>{cur}</option>}
            {opts.map((o) => <option key={o.v} value={o.v}>{L(o.l[0], o.l[1])}</option>)}
          </select>
          {hint}
        </div>
      );
    }
    case 'bool':
      return (
        <button type="button" className="switch-line" role="switch" aria-checked={!!value} onClick={() => onChange(!value)}
          style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
          <div style={{ flex: 1 }} className="small semi">{lbl(f, L)}</div>
          <span className={`toggle${value ? ' on' : ''}`} />
        </button>
      );
    case 'wards': case 'ward': {
      const many = f.type === 'wards';
      const list = many ? ((value as number[]) ?? []) : value == null ? [] : [value as number];
      const set = (w: number | null) => onChange(many ? (w == null ? [] : list.includes(w) ? list.filter((x) => x !== w) : [...list, w].sort((a, b) => a - b)) : w);
      return (
        <div className="field" style={{ margin: 0 }}>
          <span className="lbl">{lbl(f, L)}</span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            <button type="button" className={`chip${list.length === 0 ? ' on' : ''}`} onClick={() => set(null)}>{many ? L('पूरा गांव', 'Whole village') : L('कोई नहीं', 'None')}</button>
            {Array.from({ length: ctx.wardCount }, (_, i) => i + 1).map((w) => (
              <button key={w} type="button" className={`chip${list.includes(w) ? ' on' : ''}`} aria-pressed={list.includes(w)} onClick={() => set(w)}>{w}</button>
            ))}
          </div>
          {hint}
        </div>
      );
    }
    case 'days': {
      const list = (value as number[]) ?? [];
      return (
        <div className="field" style={{ margin: 0 }}>
          <span className="lbl">{lbl(f, L)}</span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {DAYS.map((d, i) => (
              <button key={i} type="button" className={`chip${list.includes(i) ? ' on' : ''}`} aria-pressed={list.includes(i)}
                onClick={() => onChange(list.includes(i) ? list.filter((x) => x !== i) : [...list, i].sort())}>{L(d[0], d[1])}</button>
            ))}
          </div>
        </div>
      );
    }
    case 'date': {
      const ts = value as Timestamp | null;
      return (
        <div className="field" style={{ margin: 0 }}>
          {head}
          <input id={id} className="input" type="date" value={ts ? dateInput(ts.toDate()) : ''}
            onChange={(e) => onChange(e.target.value ? Timestamp.fromDate(new Date(`${e.target.value}T12:00`)) : null)} />
          {hint}
        </div>
      );
    }
    case 'icon':
      return (
        <div className="field" style={{ margin: 0 }}>
          <span className="lbl">{lbl(f, L)}</span>
          <div className="icon-pick" role="radiogroup" aria-label={lbl(f, L)}>
            {Object.keys(ICONS).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={value === n} title={n} className={value === n ? 'on' : ''} onClick={() => onChange(n)}>
                <Icon name={n} />
              </button>
            ))}
          </div>
        </div>
      );
    case 'photo': case 'photos':
      return <Photos f={f} value={value} onChange={onChange} ctx={ctx} bad={!!bad} />;
    case 'i18nList': {
      const list = (value as I18n[]) ?? [];
      const put = (i: number, v: I18n | null) => onChange(v ? list.map((x, j) => (j === i ? v : x)) : list.filter((_, j) => j !== i));
      return (
        <div className="field" style={{ margin: 0 }}>
          <span className="lbl">{lbl(f, L)}</span>
          {list.map((v, i) => (
            <div key={i} className="cf-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <input className="input" value={v.hi} aria-label={`${lbl(f, L)} ${i + 1}`} onChange={(e) => put(i, { ...v, hi: e.target.value })} />
                {ctx.en && <input className="input" style={{ marginTop: 6 }} placeholder="English" lang="en" value={v.en ?? ''} onChange={(e) => put(i, { ...v, en: e.target.value })} />}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={L('हटाएं', 'Remove')} onClick={() => put(i, null)}><Trash2 /></button>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => onChange([...list, { hi: '' }])}><Plus />{L(f.add[0], f.add[1])}</button>
        </div>
      );
    }
    case 'list': {
      const list = (value as Rec[]) ?? [];
      const move = (i: number, d: number) => { const c = list.slice(); const [x] = c.splice(i, 1); c.splice(i + d, 0, x); onChange(c); };
      return (
        <div className="field" style={{ margin: 0 }}>
          {list.map((row, i) => (
            <div key={i} className="cf-item">
              <div className="row-between" style={{ marginBottom: 8 }}>
                <span className="xs semi muted">{lbl(f, L)} {i + 1}</span>
                <span className="row" style={{ gap: 2 }}>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} aria-label={L('ऊपर', 'Up')} onClick={() => move(i, -1)}><ArrowUp /></button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={i === list.length - 1} aria-label={L('नीचे', 'Down')} onClick={() => move(i, 1)}><ArrowDown /></button>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label={L('हटाएं', 'Remove')} onClick={() => onChange(list.filter((_, j) => j !== i))}><Trash2 /></button>
                </span>
              </div>
              <FieldList fields={f.fields} value={row} onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))} ctx={ctx} prefix={`${path}.${i}.`} />
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange([...list, blankOf(f.fields)])}><Plus />{L(f.add[0], f.add[1])}</button>
        </div>
      );
    }
  }
}

/** Number input that keeps what is typed ("26.") while sending numbers upward. */
function NumberInput({ id, value, onChange, min, max, bad }: { id: string; value: number | null; onChange: (v: unknown) => void; min?: number; max?: number; bad?: boolean }) {
  const [s, setS] = useState(value == null ? '' : String(value));
  useEffect(() => { if (Number(s) !== value && !(s === '' && value == null)) setS(value == null ? '' : String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input id={id} className="input" type="number" inputMode="decimal" step="any" min={min} max={max} value={s} aria-invalid={bad}
      onChange={(e) => { setS(e.target.value); onChange(e.target.value === '' ? null : Number(e.target.value)); }} />
  );
}

function Photos({ f, value, onChange, ctx, bad }: { f: Extract<Field, { type: 'photo' | 'photos' }>; value: unknown; onChange: (v: unknown) => void; ctx: Ctx; bad: boolean }) {
  const { L } = ctx;
  const many = f.type === 'photos';
  const list = many ? ((value as string[]) ?? []) : value ? [value as string] : [];
  const [busy, setBusy] = useState(false);
  const team = f.folder === 'team';
  const blocked = team && ctx.isNew;

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    ctx.setBusy(true);
    try {
      const out: string[] = [];
      for (const [i, file] of Array.from(files).slice(0, many ? 8 : 1).entries()) {
        if (!file.type.startsWith('image/')) { ctx.onError(L('केवल फोटो चुनें', 'Choose photos only')); continue; }
        const blob = team ? await squarePhoto(file) : await shrinkPhoto(file);
        const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
        out.push(await upload(`public/${f.folder}/${ctx.docId}/${Date.now()}-${i}.${ext}`, blob, blob.type));
      }
      if (out.length) onChange(many ? [...list, ...out] : out[0]);
    } catch (e) {
      ctx.onError((e as Error).message);
    } finally {
      setBusy(false);
      ctx.setBusy(false);
    }
  }

  return (
    <div className="field" style={{ margin: 0 }}>
      <span className="lbl">{lbl(f, L)} {f.req && <span className="req">*</span>}</span>
      <div className="cf-photos" aria-invalid={bad || undefined}>
        {list.map((p) => (
          <div key={p} className="thumb">
            <img src={publicFileUrl(p)} alt="" loading="lazy" />
            <button type="button" className="x" aria-label={L('फोटो हटाएं', 'Remove photo')} onClick={() => onChange(many ? list.filter((x) => x !== p) : null)}><Trash2 /></button>
          </div>
        ))}
        {(many || list.length === 0) && (
          blocked ? <div className="xs muted" style={{ alignSelf: 'center' }}>{L('पहले सेव करें, फिर फोटो जोड़ें', 'Save first, then add a photo')}</div> : (
            <label className="upload cf-add">
              <Camera />
              <span className="xs semi">{busy ? L('लग रही है…', 'Uploading…') : many ? L('फोटो जोड़ें', 'Add photos') : L('फोटो चुनें', 'Choose a photo')}</span>
              <input type="file" accept="image/*" multiple={many} disabled={busy} onChange={(e) => { const fl = e.target.files; void add(fl).then(() => { e.target.value = ''; }); }} />
            </label>
          )
        )}
      </div>
      <div className="hint">{L('फोटो अपने-आप छोटी होकर अपलोड होती है', 'Photos are made smaller before upload')}</div>
    </div>
  );
}

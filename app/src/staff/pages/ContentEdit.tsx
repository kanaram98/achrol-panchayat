// Add or change one content record (design/prototype/admin-content-edit.html), for any section in schema.ts.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Crown, ExternalLink, Globe, History, ImageDown, Languages, Lock, Save, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useDocData, useVillage } from '../../lib/data';
import { usePageTitle, useToast } from '../../lib/hooks';
import { useErrText } from '../../components/complaint';
import { can, isPradhan, useMe } from '../auth';
import { useMembers } from '../data';
import { useL } from '../l';
import { ConfirmSheet, Loading, NoPermission, useAgo } from '../ui';
import { FieldList, getPath, setPath, type Ctx } from '../content/Fields';
import { sectionOf, type Field, type Rec, type Section } from '../content/schema';
import { useSection } from './Content';

export default function ContentEdit() {
  const { section: sid, id } = useParams();
  const L = useL();
  const me = useMe();
  const section = sectionOf(sid);
  const isNew = !section?.single && !id;
  const live = useDocData<Rec>(section && !section.single && id ? doc(db, section.col, id) : null, [section?.col, id]);
  const village = useVillage();
  const all = useSection(section);
  usePageTitle(section ? L(section.label[0], section.label[1]) : L('सामग्री', 'Content'));

  if (!can(me, 'content.edit')) return <NoPermission />;
  if (!section) return <div className="card card-l">{L('यह भाग नहीं मिला', 'Section not found')}</div>;
  const rec = section.single ? (village.data as unknown as Rec | null) : live.data;
  const loading = section.single ? village.loading : !isNew && live.loading;
  if (loading && !rec) return <Loading />;
  if (!isNew && !rec) {
    return (
      <div className="card card-l">
        <div className="bold">{L('यह रिकॉर्ड नहीं मिला', 'Record not found')}</div>
        <Link className="btn btn-outline" style={{ marginTop: 12 }} to={`/staff/content?s=${section.id}`}>{L('वापस', 'Back')}</Link>
      </div>
    );
  }
  if (rec && section.readOnly?.(rec)) {
    return (
      <div className="card card-l">
        <div className="bold">{L('यह कार्ड उस व्यक्ति का अपना है', 'This card belongs to its person')}</div>
        <p className="subtle" style={{ marginTop: 6 }}>{section.note ? L(section.note[0], section.note[1]) : ''}</p>
      </div>
    );
  }
  if (isNew && all.loading && !all.data.length) return <Loading />;
  return <Editor key={`${section.id}/${id ?? 'new'}`} section={section} initial={isNew ? null : rec} all={all.data} />;
}

// ---------- check and tidy before saving ----------
function missing(f: Exclude<Field, { type: 'heading' }>, v: unknown): boolean {
  if (!f.req) return false;
  switch (f.type) {
    case 'i18n': return !(v as { hi?: string } | null)?.hi?.trim();
    case 'photo': return !v;
    case 'number': case 'money': return v == null;
    case 'url': return !String(v ?? '').trim() || String(v).trim() === 'https://';
    default: return !String(v ?? '').trim();
  }
}

function tidy(f: Exclude<Field, { type: 'heading' }>, v: unknown): unknown {
  switch (f.type) {
    case 'i18n': {
      const o = (v as { hi?: string; en?: string } | null) ?? {};
      const hi = (o.hi ?? '').trim();
      const en = (o.en ?? '').trim();
      if (!hi) return f.optional ? null : { hi: '' };
      return en ? { ...o, hi, en } : (({ en: _drop, ...rest }) => ({ ...rest, hi }))(o);
    }
    case 'text': case 'url': case 'phone': case 'email': case 'time': {
      const s = String(v ?? '').trim();
      return !s || (f.type === 'url' && s === 'https://') ? null : s;
    }
    case 'number': case 'money': return v == null || Number.isNaN(Number(v)) ? null : Number(v);
    case 'i18nList': return ((v as { hi: string; en?: string }[]) ?? []).map((x) => tidy({ ...f, type: 'i18n', k: '' } as Field & { type: 'i18n' }, x)).filter((x) => (x as { hi: string }).hi);
    case 'list': return ((v as Rec[]) ?? []).map((r) => tidyRec(r, f.fields))
      .filter((r) => Object.values(r).some((x) => x != null && x !== '' && !(typeof x === 'object' && 'hi' in (x as object) && !(x as { hi: string }).hi)));
    default: return v;
  }
}
function tidyRec(r: Rec, fields: Field[]): Rec {
  let out = r;
  for (const f of fields) if (f.type !== 'heading') out = setPath(out, f.k, tidy(f, getPath(out, f.k)));
  return out;
}

function Editor({ section, initial, all }: { section: Section; initial: Rec | null; all: Rec[] }) {
  const L = useL();
  const me = useMe();
  const toast = useToast();
  const errText = useErrText();
  const navigate = useNavigate();
  const ago = useAgo();
  const village = useVillage();
  const members = useMembers();
  const isNew = !initial;

  const [docId] = useState(() => (section.single ? 'village' : initial?.id ?? doc(collection(db, section.col)).id));
  const [data, setData] = useState<Rec>(() => {
    const { id: _id, ...rest } = initial ?? section.blank(all);
    return rest;
  });
  const [en, setEn] = useState(() => JSON.stringify(initial ?? {}).includes('"en":"'));
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const ctx: Ctx = useMemo(() => ({
    L, en, docId, isNew, wardCount: village.data?.wardCount ?? 11, bad,
    onError: setErr, setBusy: setUploading,
  }), [L, en, docId, isNew, village.data?.wardCount, bad]);

  const back = `/staff/content?s=${section.id}`;
  const who = members.data.find((m) => m.uid === initial?.updatedBy)?.name;
  const at = initial?.updatedAt as { toDate?: () => Date } | undefined;

  async function save() {
    const b = new Set<string>();
    for (const f of section.fields) if (f.type !== 'heading' && missing(f, getPath(data, f.k))) b.add(f.k);
    setBad(b);
    if (b.size) {
      setErr(L('लाल निशान वाले खाने भरें', 'Fill in the marked fields'));
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const clean = tidyRec(data, section.fields);
      let id = docId;
      if (section.idOf) {
        id = section.idOf(clean);
        if (!isNew && id !== initial?.id) throw new Error(L('वर्ष नहीं बदला जा सकता — नए वर्ष का बजट अलग से जोड़ें', 'The year cannot change — add a new year’s budget instead'));
        if (isNew && (await getDoc(doc(db, section.col, id))).exists()) throw new Error(L(`${id} का बजट पहले से है — उसे बदलें`, `A ${id} budget already exists — change that one`));
      }
      const ref = section.single ? doc(db, section.col) : doc(db, section.col, id);
      await setDoc(ref, { ...clean, ...(section.fixed ?? {}), updatedBy: me.uid, updatedAt: serverTimestamp() });
      toast(L('सेव हुआ — ऐप में दिख रहा है', 'Saved — it shows in the app now'));
      if (isNew) navigate(`/staff/content/${section.id}/${id}`, { replace: true });
    } catch (e) {
      setErr(e instanceof Error && !('code' in e) ? e.message : errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteDoc(doc(db, section.col, docId));
      toast(L('हटाया गया', 'Deleted'));
      navigate(back, { replace: true });
    } catch (e) {
      setErr(errText(e));
      setDeleting(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-l">
      <Link className="row small semi hide-m" to={back} style={{ gap: 6, color: 'var(--green-700)' }}><ArrowLeft style={{ width: 18 }} />{L(section.label[0], section.label[1])}</Link>
      <div className="two" style={{ ['--aside' as string]: '320px' }}>
        <form className="card card-l" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
          <button type="button" className="switch-line" role="switch" aria-checked={en} onClick={() => setEn(!en)}
            style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line-2)', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', marginBottom: 8 }}>
            <span className="ico sm blue"><Languages /></span>
            <div style={{ flex: 1 }}><div className="small semi">{L('अंग्रेज़ी भी लिखें', 'Also write in English')}</div><div className="xs muted">{L('खाली रहने पर अंग्रेज़ी वालों को हिंदी दिखेगी', 'Left empty, English readers see the Hindi')}</div></div>
            <span className={`toggle${en ? ' on' : ''}`} />
          </button>
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <FieldList fields={section.fields} value={data} onChange={(v) => { setData(v); if (bad.size) setBad(new Set()); if (err) setErr(''); }} ctx={ctx} />
          </fieldset>
          {err && <p className="err-text" role="alert" style={{ marginTop: 14 }}>{err}</p>}
          <div className="row wrap" style={{ gap: 10, marginTop: 22 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1, minWidth: 200 }} disabled={busy || uploading}><Save />{busy ? L('सेव हो रहा है…', 'Saving…') : L('सेव करें', 'Save')}</button>
            <Link className="btn btn-outline" to={back}>{L('रद्द करें', 'Cancel')}</Link>
          </div>
        </form>

        <aside className="stack-l" style={{ position: 'sticky', top: 96, alignSelf: 'start' }}>
          <div className="card">
            <div className="bold" style={{ marginBottom: 10 }}>{L('सेव करते ही', 'When you save')}</div>
            <div className="row small" style={{ gap: 8, padding: '4px 0' }}><Globe style={{ width: 18, color: 'var(--green-700)' }} />{L('ऐप में तुरंत दिखेगा', 'It shows in the app at once')}</div>
            <div className="row small" style={{ gap: 8, padding: '4px 0' }}><History style={{ width: 18, color: 'var(--green-700)' }} />{L('किसने, कब बदला — गतिविधि लॉग में दर्ज', 'Who changed it and when goes into the activity log')}</div>
            <div className="row small" style={{ gap: 8, padding: '4px 0' }}><ImageDown style={{ width: 18, color: 'var(--green-700)' }} />{L('फोटो अपने-आप छोटी होकर अपलोड', 'Photos are made smaller before upload')}</div>
            {section.publicPath && !isNew && (
              <a className="row small semi" style={{ gap: 6, color: 'var(--green-700)', marginTop: 10 }} href={section.publicPath({ ...data, id: docId })} target="_blank" rel="noreferrer">
                <ExternalLink style={{ width: 16 }} />{L('ग्रामवासियों को कैसा दिखता है', 'See it as villagers do')}
              </a>
            )}
          </div>
          {!isNew && (who || at?.toDate) && (
            <div className="card">
              <div className="xs muted">{L('पिछला बदलाव', 'Last change')}</div>
              <div className="small semi" style={{ marginTop: 4 }}>{[who, at?.toDate ? ago(at.toDate()) : ''].filter(Boolean).join(' · ')}</div>
            </div>
          )}
          {!isNew && !section.single && (
            <div className="card">
              <div className="row xs semi" style={{ gap: 6, color: 'var(--ink-3)', marginBottom: 8 }}><Crown style={{ width: 14 }} />{L('हटाना केवल प्रधान', 'Only the Pradhan can delete')}</div>
              {isPradhan(me)
                ? <button type="button" className="btn btn-ghost btn-block" style={{ color: 'var(--terracotta-600)' }} onClick={() => setDeleting(true)}><Trash2 />{L('हटाएं', 'Delete')}</button>
                : <div className="row small muted" style={{ gap: 6 }}><Lock style={{ width: 16 }} />{L('आप हटा नहीं सकते', 'You cannot delete')}</div>}
            </div>
          )}
        </aside>
      </div>

      <ConfirmSheet open={deleting} onClose={() => setDeleting(false)} danger busy={busy}
        title={L('इसे हटाएं?', 'Delete this?')} text={L('यह ऐप से हट जाएगा। यह वापस नहीं आएगा।', 'It disappears from the app. This cannot be undone.')}
        confirmLabel={L('हटाएं', 'Delete')} onConfirm={() => void remove()} />
    </div>
  );
}

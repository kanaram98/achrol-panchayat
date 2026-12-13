// What each content section holds and how its form looks. The form engine (Fields.tsx) and the
// hub (pages/Content.tsx) read only this; adding a field here adds it everywhere.
import { currentFY, recentFYs } from '../../lib/format';

/** [Hindi, English] */
export type Txt = [string, string];
export interface Opt { v: string; l: Txt }

interface Base { k: string; label: Txt; hint?: Txt; req?: boolean; half?: boolean }
export type Field =
  | (Base & { type: 'i18n'; max?: number; multiline?: boolean; optional?: boolean })
  | (Base & { type: 'text' | 'url' | 'phone' | 'email' | 'time'; max?: number; multiline?: boolean })
  | (Base & { type: 'number' | 'money'; min?: number; max?: number })
  | (Base & { type: 'range' })
  | (Base & { type: 'select'; options: Opt[] | (() => Opt[]); numeric?: boolean })
  | (Base & { type: 'bool' })
  | (Base & { type: 'wards' | 'ward' | 'days' | 'date' | 'icon' })
  | (Base & { type: 'photo' | 'photos'; folder: string })
  | (Base & { type: 'i18nList'; add: Txt })
  | (Base & { type: 'list'; add: Txt; fields: Field[] })
  | { type: 'heading'; label: Txt; k?: undefined };

export type SectionId = 'schemes' | 'works' | 'budgets' | 'gallery' | 'contacts' | 'team' | 'services' | 'links' | 'village';

export interface Section {
  id: SectionId;
  /** Firestore collection, or for a single record the document path. */
  col: string;
  single?: boolean;
  icon: string;
  label: Txt;
  /** The add button. */
  addLabel?: Txt;
  fields: Field[];
  /** A new record. */
  blank: (all: Rec[]) => Rec;
  /** The document id for a new record (default: generated). */
  idOf?: (d: Rec) => string;
  title: (d: Rec, tr: (v: unknown) => string) => string;
  sub?: (d: Rec, tr: (v: unknown) => string, L: (h: string, e: string) => string) => string;
  sort?: (a: Rec, b: Rec) => number;
  /** Shown in the list, read-only (e.g. team cards that people edit themselves). */
  readOnly?: (d: Rec) => boolean;
  /** Where villagers see it. */
  publicPath?: (d: Rec) => string;
  /** Always written (rules need them). */
  fixed?: Rec;
  note?: Txt;
}

export type Rec = Record<string, unknown> & { id?: string };

const byOrder = (a: Rec, b: Rec) => Number(a.order ?? 0) - Number(b.order ?? 0);
const nextOrder = (all: Rec[]) => all.reduce((m, d) => Math.max(m, Number(d.order ?? 0)), 0) + 1;
const order: Field = { k: 'order', type: 'number', label: ['क्रम (छोटा पहले)', 'Order (lower first)'], half: true, min: 0, max: 9999 };
const hiOf = (v: unknown) => (v && typeof v === 'object' ? String((v as { hi?: string }).hi ?? '') : String(v ?? ''));

const fyOptions = () => {
  const next = Number(currentFY().slice(0, 4)) + 1;
  return [`${next}-${String((next + 1) % 100).padStart(2, '0')}`, ...recentFYs(4)].map((v) => ({ v, l: [v, v] as Txt }));
};
const money = (n: unknown) => `₹${(Number(n ?? 0) / 100000).toFixed(2)} लाख`;

export const SECTIONS: Section[] = [
  {
    id: 'schemes', col: 'schemes', icon: 'scroll-text', label: ['योजनाएं', 'Schemes'], addLabel: ['नई योजना', 'New scheme'],
    blank: (all) => ({ name: { hi: '' }, level: 'state', category: 'pension', icon: 'scroll-text', tone: 'green', summary: { hi: '' }, description: { hi: '' },
      highlights: [], eligibility: [], notEligible: null, documents: [], howToApply: [], officialUrl: null, featured: false, active: true, order: nextOrder(all) }),
    title: (d, tr) => tr(d.name),
    sub: (d, _tr, L) => [d.level === 'central' ? L('केंद्र', 'Central') : d.level === 'both' ? L('केंद्र व राज्य', 'Central & state') : L('राज्य', 'State'),
      d.active === false ? L('छिपी हुई', 'hidden') : '', d.featured ? L('होम पेज पर', 'on home page') : ''].filter(Boolean).join(' · '),
    sort: byOrder,
    publicPath: (d) => `/schemes/${d.id}`,
    fields: [
      { type: 'heading', label: ['योजना की जानकारी', 'About the scheme'] },
      { k: 'name', type: 'i18n', label: ['योजना का नाम', 'Scheme name'], req: true, max: 120 },
      { k: 'summary', type: 'i18n', label: ['एक लाइन में', 'In one line'], req: true, max: 200 },
      { k: 'description', type: 'i18n', label: ['विवरण', 'Description'], multiline: true, max: 3000 },
      { k: 'level', type: 'select', label: ['किसकी योजना', 'Run by'], half: true, options: [
        { v: 'central', l: ['केंद्र सरकार', 'Central government'] }, { v: 'state', l: ['राज्य सरकार', 'State government'] }, { v: 'both', l: ['दोनों', 'Both'] }] },
      { k: 'category', type: 'select', label: ['श्रेणी', 'Category'], half: true, options: [
        { v: 'housing', l: ['आवास', 'Housing'] }, { v: 'employment', l: ['रोज़गार', 'Employment'] }, { v: 'farmer', l: ['किसान', 'Farmers'] },
        { v: 'pension', l: ['पेंशन', 'Pension'] }, { v: 'health', l: ['स्वास्थ्य', 'Health'] }, { v: 'education', l: ['शिक्षा', 'Education'] },
        { v: 'women-child', l: ['महिला व बाल', 'Women & children'] }, { v: 'sanitation', l: ['स्वच्छता', 'Sanitation'] },
        { v: 'food', l: ['राशन', 'Ration'] }, { v: 'energy', l: ['रसोई गैस', 'Cooking gas'] }] },
      { k: 'icon', type: 'icon', label: ['चिह्न', 'Icon'] },
      { k: 'tone', type: 'select', label: ['रंग', 'Colour'], half: true, options: [
        { v: 'green', l: ['हरा', 'Green'] }, { v: 'gold', l: ['सुनहरा', 'Gold'] }, { v: 'blue', l: ['नीला', 'Blue'] }, { v: 'red', l: ['लाल', 'Red'] }] },
      order,
      { k: 'active', type: 'bool', label: ['ऐप में दिखाएं', 'Show in the app'] },
      { k: 'featured', type: 'bool', label: ['होम पेज पर दिखाएं', 'Show on the home page'] },
      { type: 'heading', label: ['मुख्य लाभ', 'Main benefits'] },
      { k: 'highlights', type: 'list', label: ['लाभ', 'Benefits'], add: ['लाभ जोड़ें', 'Add a benefit'], fields: [
        { k: 'label', type: 'i18n', label: ['क्या', 'What'], max: 60, half: true },
        { k: 'value', type: 'i18n', label: ['कितना', 'How much'], max: 60, half: true },
        { k: 'note', type: 'i18n', label: ['टिप्पणी', 'Note'], max: 120 }] },
      { type: 'heading', label: ['पात्रता और दस्तावेज़', 'Who can apply, documents'] },
      { k: 'eligibility', type: 'i18nList', label: ['कौन ले सकता है', 'Who is eligible'], add: ['शर्त जोड़ें', 'Add a condition'] },
      { k: 'notEligible', type: 'i18n', label: ['कौन नहीं ले सकता', 'Who is not eligible'], multiline: true, optional: true, max: 500 },
      { k: 'documents', type: 'i18nList', label: ['ज़रूरी दस्तावेज़', 'Documents needed'], add: ['दस्तावेज़ जोड़ें', 'Add a document'] },
      { type: 'heading', label: ['आवेदन कैसे करें', 'How to apply'] },
      { k: 'howToApply', type: 'list', label: ['कदम', 'Steps'], add: ['कदम जोड़ें', 'Add a step'], fields: [
        { k: 'title', type: 'i18n', label: ['कदम', 'Step'], max: 80 },
        { k: 'detail', type: 'i18n', label: ['विवरण', 'Detail'], max: 300, multiline: true }] },
      { k: 'officialUrl', type: 'url', label: ['सरकारी वेबसाइट', 'Official website'], max: 300 },
    ],
  },
  {
    id: 'works', col: 'works', icon: 'shovel', label: ['विकास कार्य', 'Development works'], addLabel: ['नया कार्य', 'New work'],
    blank: () => ({ fy: currentFY(), title: { hi: '' }, description: { hi: '' }, wards: [], fundSource: { hi: '' }, sanctionedAmount: 0, spentAmount: 0,
      progress: 0, status: 'planned', startDate: null, endDate: null, photos: { before: [], after: [] } }),
    title: (d, tr) => tr(d.title),
    sub: (d, tr, L) => [String(d.fy), (d.wards as number[])?.length ? L(`वार्ड ${(d.wards as number[]).join(', ')}`, `Ward ${(d.wards as number[]).join(', ')}`) : L('पूरा गांव', 'Whole village'),
      tr(d.fundSource), money(d.sanctionedAmount), `${d.progress ?? 0}%`].filter(Boolean).join(' · '),
    sort: (a, b) => String(b.fy).localeCompare(String(a.fy)) || ['ongoing', 'planned', 'completed'].indexOf(String(a.status)) - ['ongoing', 'planned', 'completed'].indexOf(String(b.status)),
    publicPath: () => '/works',
    fields: [
      { type: 'heading', label: ['कार्य की जानकारी', 'About the work'] },
      { k: 'title', type: 'i18n', label: ['कार्य का नाम', 'Name of the work'], req: true, max: 120 },
      { k: 'description', type: 'i18n', label: ['विवरण', 'Description'], multiline: true, max: 1000 },
      { k: 'wards', type: 'wards', label: ['वार्ड', 'Wards'], hint: ['कोई न चुनें तो "पूरा गांव"', 'None chosen means "whole village"'] },
      { k: 'fy', type: 'select', label: ['वित्त वर्ष', 'Financial year'], half: true, options: fyOptions },
      { k: 'fundSource', type: 'i18n', label: ['फंड', 'Fund'], half: true, max: 60, hint: ['जैसे: 15वां वित्त आयोग, मनरेगा', 'e.g. 15th Finance Commission, MGNREGA'] },
      { k: 'sanctionedAmount', type: 'money', label: ['स्वीकृत लागत (₹)', 'Sanctioned (₹)'], half: true, min: 0 },
      { k: 'spentAmount', type: 'money', label: ['अब तक खर्च (₹)', 'Spent so far (₹)'], half: true, min: 0 },
      { type: 'heading', label: ['प्रगति', 'Progress'] },
      { k: 'status', type: 'select', label: ['स्थिति', 'Status'], options: [
        { v: 'planned', l: ['स्वीकृत', 'Sanctioned'] }, { v: 'ongoing', l: ['प्रगति पर', 'In progress'] }, { v: 'completed', l: ['पूर्ण', 'Completed'] }] },
      { k: 'progress', type: 'range', label: ['काम कितना हुआ', 'How much is done'] },
      { k: 'startDate', type: 'date', label: ['शुरू', 'Started'], half: true },
      { k: 'endDate', type: 'date', label: ['पूरा / पूरा होने की उम्मीद', 'Finished / expected'], half: true },
      { type: 'heading', label: ['फोटो — पहले और बाद', 'Photos — before and after'] },
      { k: 'photos.before', type: 'photos', label: ['पहले', 'Before'], folder: 'works' },
      { k: 'photos.after', type: 'photos', label: ['अभी / बाद', 'Now / after'], folder: 'works' },
    ],
  },
  {
    id: 'budgets', col: 'budgets', icon: 'landmark', label: ['बजट', 'Budget'], addLabel: ['नए वर्ष का बजट', 'Budget for a new year'],
    blank: () => ({ fy: currentFY(), received: [], spent: [], mgnregaPersonDays: null }),
    idOf: (d) => String(d.fy),
    title: (d) => `${d.fy}`,
    sub: (d, _tr, L) => {
      const sum = (l: unknown) => ((l as { amount: number }[]) ?? []).reduce((s, x) => s + Number(x.amount || 0), 0);
      return L(`प्राप्त ${money(sum(d.received))} · खर्च ${money(sum(d.spent))}`, `Received ${money(sum(d.received))} · spent ${money(sum(d.spent))}`);
    },
    sort: (a, b) => String(b.fy).localeCompare(String(a.fy)),
    publicPath: () => '/works',
    fields: [
      { k: 'fy', type: 'select', label: ['वित्त वर्ष', 'Financial year'], options: fyOptions, hint: ['हर वर्ष का एक बजट', 'One budget per year'] },
      { type: 'heading', label: ['प्राप्त राशि', 'Money received'] },
      { k: 'received', type: 'list', label: ['प्राप्त', 'Received'], add: ['स्रोत जोड़ें', 'Add a source'], fields: [
        { k: 'label', type: 'i18n', label: ['कहां से', 'From'], max: 60, half: true },
        { k: 'amount', type: 'money', label: ['राशि (₹)', 'Amount (₹)'], half: true, min: 0 }] },
      { type: 'heading', label: ['खर्च', 'Spent'] },
      { k: 'spent', type: 'list', label: ['खर्च', 'Spent'], add: ['मद जोड़ें', 'Add a head'], fields: [
        { k: 'label', type: 'i18n', label: ['किस पर', 'On what'], max: 60, half: true },
        { k: 'amount', type: 'money', label: ['राशि (₹)', 'Amount (₹)'], half: true, min: 0 }] },
      { k: 'mgnregaPersonDays', type: 'number', label: ['मनरेगा मानव दिवस', 'MGNREGA person-days'], min: 0, hint: ['खाली छोड़ सकते हैं', 'Can be left empty'] },
    ],
  },
  {
    id: 'gallery', col: 'gallery', icon: 'map', label: ['फोटो गैलरी', 'Photo gallery'], addLabel: ['नई फोटो', 'New photo'],
    blank: (all) => ({ path: null, caption: { hi: '' }, album: null, kind: 'photo', count: null, tone: 1 + (all.length % 6), featured: false, wide: false, takenAt: null, order: nextOrder(all) }),
    title: (d, tr) => tr(d.caption),
    sub: (d, tr, L) => [d.album ? tr(d.album) : '', d.path ? '' : L('फोटो नहीं लगी', 'no photo yet'), d.featured ? L('बड़ी', 'large') : ''].filter(Boolean).join(' · '),
    sort: byOrder,
    publicPath: () => '/gallery',
    fields: [
      { k: 'path', type: 'photo', label: ['फोटो', 'Photo'], folder: 'gallery', req: true },
      { k: 'caption', type: 'i18n', label: ['फोटो के बारे में', 'Caption'], req: true, max: 120 },
      { k: 'album', type: 'i18n', label: ['एल्बम', 'Album'], optional: true, max: 60, half: true, hint: ['जैसे: ग्राम सभा, विकास कार्य', 'e.g. Gram Sabha, works'] },
      { k: 'takenAt', type: 'date', label: ['कब की है', 'Taken on'], half: true },
      order,
      { k: 'featured', type: 'bool', label: ['बड़ी दिखाएं', 'Show large'] },
    ],
  },
  {
    id: 'contacts', col: 'contacts', icon: 'siren', label: ['संपर्क व हेल्पलाइन', 'Contacts & helplines'], addLabel: ['नया संपर्क', 'New contact'],
    blank: (all) => ({ scope: 'local', icon: 'shield', name: { hi: '' }, phone: '', note: null, sos: false, order: nextOrder(all) }),
    title: (d, tr) => tr(d.name),
    sub: (d, _tr, L) => [String(d.display || d.phone || ''), d.scope === 'helpline' ? L('हेल्पलाइन', 'Helpline') : L('स्थानीय', 'Local'), d.sos ? L('आपातकाल', 'Emergency') : ''].filter(Boolean).join(' · '),
    sort: (a, b) => String(a.scope).localeCompare(String(b.scope)) || byOrder(a, b),
    publicPath: () => '/contacts',
    fields: [
      { k: 'name', type: 'i18n', label: ['नाम', 'Name'], req: true, max: 80 },
      { k: 'phone', type: 'phone', label: ['नंबर', 'Number'], req: true, half: true, max: 20, hint: ['जैसे 112 या +919876543210', 'e.g. 112 or +919876543210'] },
      { k: 'display', type: 'text', label: ['नंबर ऐसे दिखे (वैकल्पिक)', 'Show the number as (optional)'], half: true, max: 30 },
      { k: 'scope', type: 'select', label: ['प्रकार', 'Kind'], half: true, options: [{ v: 'helpline', l: ['सरकारी हेल्पलाइन', 'Government helpline'] }, { v: 'local', l: ['गांव / आसपास', 'Village / nearby'] }] },
      order,
      { k: 'note', type: 'i18n', label: ['टिप्पणी', 'Note'], optional: true, max: 120, hint: ['जैसे: सुबह 9 – दोपहर 3', 'e.g. 9 AM – 3 PM'] },
      { k: 'icon', type: 'icon', label: ['चिह्न', 'Icon'] },
      { k: 'sos', type: 'bool', label: ['आपातकाल वाली टाइल में दिखाएं', 'Show in the emergency tiles'] },
    ],
  },
  {
    id: 'team', col: 'team', icon: 'heart-handshake', label: ['टीम (बिना लॉगिन वाले)', 'Team (without a login)'], addLabel: ['नया व्यक्ति', 'New person'],
    note: ['जो लोग लॉगिन करते हैं, उनका कार्ड वे स्वयं "मेरी प्रोफ़ाइल" से बदलते हैं; नाम, पद और नंबर प्रधान "सदस्य" पेज से।', 'People who log in edit their own card from “My profile”; the Pradhan changes their name, post and number on the Members page.'],
    blank: (all) => ({ group: 'office', name: { hi: '' }, designation: { hi: '' }, ward: null, phone: null, showPhone: true, address: null, showAddress: true,
      photoPath: null, message: null, hours: null, order: nextOrder(all) }),
    fixed: { memberUid: null },
    title: (d, tr) => tr(d.name),
    sub: (d, tr, L) => [tr(d.designation), d.ward ? L(`वार्ड ${d.ward}`, `Ward ${d.ward}`) : '', d.memberUid ? L('लॉगिन वाले — स्वयं बदलते हैं', 'logs in — edits own card') : ''].filter(Boolean).join(' · '),
    sort: byOrder,
    readOnly: (d) => !!d.memberUid,
    publicPath: () => '/team',
    fields: [
      { k: 'photoPath', type: 'photo', label: ['फोटो', 'Photo'], folder: 'team' },
      { k: 'name', type: 'i18n', label: ['नाम', 'Name'], req: true, max: 80 },
      { k: 'designation', type: 'i18n', label: ['पद', 'Post'], req: true, max: 80, hint: ['जैसे: आंगनवाड़ी कार्यकर्ता', 'e.g. Anganwadi worker'] },
      { k: 'group', type: 'select', label: ['समूह', 'Group'], half: true, options: [{ v: 'head', l: ['मुखिया', 'Head'] }, { v: 'office', l: ['कार्यालय / कर्मचारी', 'Office / workers'] }, { v: 'ward', l: ['वार्ड पंच', 'Ward members'] }] },
      { k: 'ward', type: 'ward', label: ['वार्ड', 'Ward'], half: true },
      { k: 'phone', type: 'phone', label: ['मोबाइल नंबर', 'Mobile number'], half: true, max: 20 },
      order,
      { k: 'showPhone', type: 'bool', label: ['नंबर दिखाएं', 'Show the number'] },
      { k: 'address', type: 'text', label: ['पता', 'Address'], multiline: true, max: 300 },
      { k: 'showAddress', type: 'bool', label: ['पता दिखाएं', 'Show the address'] },
      { k: 'hours', type: 'i18n', label: ['मिलने का समय', 'When to meet'], optional: true, max: 100 },
      { k: 'message', type: 'i18n', label: ['संदेश', 'Message'], optional: true, multiline: true, max: 500 },
    ],
  },
  {
    id: 'services', col: 'services', icon: 'id-card', label: ['कार्यालय सेवाएं', 'Office services'], addLabel: ['नई सेवा', 'New service'],
    blank: (all) => ({ icon: 'id-card', name: { hi: '' }, documents: { hi: '' }, duration: { hi: '' }, fee: null, order: nextOrder(all) }),
    title: (d, tr) => tr(d.name),
    sub: (d, tr) => [tr(d.duration), d.fee ? tr(d.fee) : ''].filter(Boolean).join(' · '),
    sort: byOrder,
    publicPath: () => '/services',
    fields: [
      { k: 'name', type: 'i18n', label: ['सेवा', 'Service'], req: true, max: 100 },
      { k: 'documents', type: 'i18n', label: ['ज़रूरी दस्तावेज़', 'Documents needed'], req: true, multiline: true, max: 400 },
      { k: 'duration', type: 'i18n', label: ['कितने दिन में', 'Takes'], req: true, half: true, max: 40 },
      { k: 'fee', type: 'i18n', label: ['शुल्क', 'Fee'], optional: true, half: true, max: 40 },
      { k: 'icon', type: 'icon', label: ['चिह्न', 'Icon'] },
      order,
    ],
  },
  {
    id: 'links', col: 'links', icon: 'key-round', label: ['सरकारी पोर्टल', 'Government portals'], addLabel: ['नया पोर्टल', 'New portal'],
    blank: (all) => ({ icon: 'key-round', name: { hi: '' }, url: 'https://', order: nextOrder(all) }),
    title: (d, tr) => tr(d.name),
    sub: (d) => String(d.url ?? '').replace(/^https?:\/\//, ''),
    sort: byOrder,
    publicPath: () => '/services',
    fields: [
      { k: 'name', type: 'i18n', label: ['नाम', 'Name'], req: true, max: 80 },
      { k: 'url', type: 'url', label: ['वेबसाइट', 'Website'], req: true, max: 300 },
      { k: 'icon', type: 'icon', label: ['चिह्न', 'Icon'] },
      order,
    ],
  },
  {
    id: 'village', col: 'settings/village', single: true, icon: 'house', label: ['गांव की जानकारी', 'About the village'],
    blank: () => ({}),
    title: (d, tr) => tr(d.name),
    publicPath: () => '/about',
    fields: [
      { type: 'heading', label: ['गांव', 'Village'] },
      { k: 'name', type: 'i18n', label: ['गांव का नाम', 'Village name'], req: true, max: 60, half: true },
      { k: 'block', type: 'i18n', label: ['पंचायत समिति / ब्लॉक', 'Block'], optional: true, max: 60, half: true },
      { k: 'district', type: 'i18n', label: ['ज़िला', 'District'], req: true, max: 60, half: true },
      { k: 'state', type: 'i18n', label: ['राज्य', 'State'], req: true, max: 60, half: true },
      { k: 'pin', type: 'text', label: ['पिन कोड', 'PIN code'], max: 6, half: true },
      { k: 'wardCount', type: 'number', label: ['वार्ड कितने', 'Number of wards'], req: true, min: 1, max: 50, half: true },
      { k: 'population', type: 'number', label: ['जनसंख्या', 'Population'], min: 0, half: true },
      { k: 'households', type: 'number', label: ['परिवार', 'Households'], min: 0, half: true },
      { k: 'literacy', type: 'number', label: ['साक्षरता (%)', 'Literacy (%)'], min: 0, max: 100, half: true },
      { k: 'about', type: 'i18n', label: ['गांव के बारे में', 'About the village'], multiline: true, max: 3000 },
      { k: 'facilities', type: 'list', label: ['सुविधाएं', 'Facilities'], add: ['सुविधा जोड़ें', 'Add a facility'], fields: [
        { k: 'icon', type: 'icon', label: ['चिह्न', 'Icon'] },
        { k: 'name', type: 'i18n', label: ['सुविधा', 'Facility'], max: 60, half: true },
        { k: 'detail', type: 'i18n', label: ['विवरण', 'Detail'], max: 120, half: true }] },
      { type: 'heading', label: ['पंचायत कार्यालय', 'Panchayat office'] },
      { k: 'office.address', type: 'i18n', label: ['पता', 'Address'], multiline: true, max: 300 },
      { k: 'office.phone', type: 'phone', label: ['फ़ोन', 'Phone'], max: 20, half: true },
      { k: 'office.email', type: 'email', label: ['ई-मेल', 'Email'], max: 80, half: true },
      { k: 'office.openDays', type: 'days', label: ['किन दिनों खुला', 'Open on'] },
      { k: 'office.openFrom', type: 'time', label: ['कब से', 'From'], half: true },
      { k: 'office.openTo', type: 'time', label: ['कब तक', 'Until'], half: true },
      { k: 'office.hours', type: 'list', label: ['समय (जैसा दिखे)', 'Hours (as shown)'], add: ['लाइन जोड़ें', 'Add a line'], fields: [
        { k: 'label', type: 'i18n', label: ['दिन', 'Days'], max: 40, half: true },
        { k: 'value', type: 'i18n', label: ['समय', 'Time'], max: 40, half: true }] },
      { k: 'office.lat', type: 'number', label: ['अक्षांश (नक्शे के लिए)', 'Latitude (for the map)'], half: true, min: -90, max: 90 },
      { k: 'office.lng', type: 'number', label: ['देशांतर', 'Longitude'], half: true, min: -180, max: 180 },
    ],
  },
];

export const sectionOf = (id: string | undefined) => SECTIONS.find((s) => s.id === id);
export { hiOf };

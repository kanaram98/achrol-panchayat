// Family register: input checks, the summary staff lists read, scheme gaps and village counts
// (docs/03-database-schema.md#familiesid). Pure functions, shared by the callables and the seed.
//
// What is never stored: full Aadhaar / Jan Aadhaar / ration card numbers (last 4 digits only),
// card photos, caste or religion.

export const RATION = ['aay', 'bpl', 'sbpl', 'nfsa', 'apl', 'none'] as const;
export const POOR: Ration[] = ['aay', 'bpl', 'sbpl'];
export const YNA = ['yes', 'no', 'applied'] as const;
export const HOUSE = ['pakka', 'kutcha', 'pmay'] as const;
export const PENSION = ['none', 'old', 'widow', 'disabled'] as const;
export const FOLLOW = ['none', 'applied', 'sanctioned'] as const;
export const SEX = ['m', 'f', 'o'] as const;
export const FACILITIES = ['toilet', 'tap', 'lpg', 'power'] as const;

export type Ration = typeof RATION[number];
export type Yna = typeof YNA[number];
export type House = typeof HOUSE[number];
export type Pension = typeof PENSION[number];
export type Follow = typeof FOLLOW[number];
export type Sex = typeof SEX[number];
export type Facility = typeof FACILITIES[number];

export interface Person {
  id: string;            // short id that stays with the person when the list is reordered
  name: string;
  rel: string;           // relation to the head ("मुखिया" for the head)
  sex: Sex;
  age: number;
  aadhaar4: string | null;
  widow: boolean;
  disabled: boolean;
  pension: Pension;
  follow: Follow;        // follow-up when a pension is missing
  note: string | null;
}

export interface FamilyInput {
  ward: number;
  house: string;
  mohalla: string | null;
  head: string;
  phone: string | null;
  janAadhaar4: string | null;
  ration: Ration;
  rationLast4: string | null;
  jobCard: Yna;
  jobDays: number | null;
  houseType: House;
  houseFollow: Follow;   // kutcha house: PM Awas applied?
  cardFollow: Follow;    // no ration card: applied?
  toilet: Yna;
  tap: Yna;
  lpg: Yna;
  power: Yna;
  members: Person[];
  consent: boolean;
}

/** Gap keys. Person gaps are counted per person, family gaps per family. */
export type GapKey = 'pension.old' | 'pension.widow' | 'pension.disabled' | 'card' | 'house' | 'jobcard' | Facility;
export const GAP_KEYS: GapKey[] = ['pension.old', 'pension.widow', 'pension.disabled', 'card', 'tap', 'house', 'lpg', 'toilet', 'jobcard', 'power'];

export interface GapPerson { pid: string; name: string; age: number; kind: GapKey; follow: Follow }

/** What lists, dashboards and the gaps page read (families/{id}). No numbers, no member list. */
export interface FamilySummary {
  ward: number;
  house: string;
  houseKey: string;      // for sorting: "005/0112"
  mohalla: string | null;
  head: string;
  size: number;
  male: number;
  female: number;
  ration: Ration;
  jobCard: Yna;
  jobDays: number | null;
  houseType: House;
  toilet: Yna;
  tap: Yna;
  lpg: Yna;
  power: Yna;
  gaps: GapKey[];         // distinct gap kinds, for "families with gap X"
  gapCount: number;       // people + family gaps
  gapPeople: GapPerson[]; // for the gaps list (name and age only)
  follow: Partial<Record<GapKey, Follow>>; // family-level follow-ups
}

/** The part read only through getFamily (which logs the view): families/{id}/private/detail. */
export interface FamilyDetail {
  phone: string | null;
  janAadhaar4: string | null;
  rationLast4: string | null;
  members: Person[];
}

const str = (v: unknown, min: number, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  return t.length >= min && t.length <= max ? t : null;
};
const optStr = (v: unknown, max: number): string | null | undefined => {
  if (v == null || v === '') return null;
  return str(v, 1, max) ?? undefined;   // undefined = invalid
};
const last4 = (v: unknown): string | null | undefined => {
  if (v == null || v === '') return null;
  return typeof v === 'string' && /^\d{4}$/.test(v) ? v : undefined;
};
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

/** Checks and cleans what the app sent. Returns null when anything is wrong. */
export function cleanFamily(raw: unknown, wardCount: number): FamilyInput | null {
  const d = (raw ?? {}) as Record<string, unknown>;
  const ward = Number(d.ward);
  if (!Number.isInteger(ward) || ward < 1 || ward > wardCount) return null;
  const house = str(d.house, 1, 20);
  const head = str(d.head, 2, 60);
  const mohalla = optStr(d.mohalla, 80);
  const janAadhaar4 = last4(d.janAadhaar4);
  const rationLast4 = last4(d.rationLast4);
  let phone: string | null = null;
  if (d.phone != null && d.phone !== '') {
    const digits = String(d.phone).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(digits)) return null;
    phone = digits;
  }
  if (!house || !head || mohalla === undefined || janAadhaar4 === undefined || rationLast4 === undefined) return null;
  if (!oneOf(RATION, d.ration) || !oneOf(YNA, d.jobCard) || !oneOf(HOUSE, d.houseType)) return null;
  if (!oneOf(FOLLOW, d.houseFollow ?? 'none') || !oneOf(FOLLOW, d.cardFollow ?? 'none')) return null;
  for (const f of FACILITIES) if (!oneOf(YNA, d[f])) return null;
  let jobDays: number | null = null;
  if (d.jobCard === 'yes' && d.jobDays != null && d.jobDays !== '') {
    jobDays = Number(d.jobDays);
    if (!Number.isInteger(jobDays) || jobDays < 0 || jobDays > 366) return null;
  }
  if (d.consent !== true) return null;
  if (!Array.isArray(d.members) || d.members.length < 1 || d.members.length > 25) return null;
  const ids = new Set<string>();
  const members: Person[] = [];
  for (const r of d.members as Record<string, unknown>[]) {
    const id = typeof r?.id === 'string' && /^[a-z0-9]{4,12}$/.test(r.id) ? r.id : null;
    const name = str(r?.name, 1, 60);
    const rel = str(r?.rel, 1, 30);
    const age = Number(r?.age);
    const aadhaar4 = last4(r?.aadhaar4);
    const note = optStr(r?.note, 120);
    if (!id || ids.has(id) || !name || !rel || !Number.isInteger(age) || age < 0 || age > 120) return null;
    if (aadhaar4 === undefined || note === undefined || !oneOf(SEX, r.sex) || !oneOf(PENSION, r.pension)) return null;
    if (!oneOf(FOLLOW, r.follow ?? 'none')) return null;
    ids.add(id);
    members.push({
      id, name, rel, sex: r.sex, age, aadhaar4, widow: r.widow === true, disabled: r.disabled === true,
      pension: r.pension, follow: (r.follow as Follow) ?? 'none', note,
    });
  }
  return {
    ward, house, mohalla, head, phone, janAadhaar4, ration: d.ration, rationLast4,
    jobCard: d.jobCard, jobDays, houseType: d.houseType,
    houseFollow: (d.houseFollow as Follow) ?? 'none', cardFollow: (d.cardFollow as Follow) ?? 'none',
    toilet: d.toilet as Yna, tap: d.tap as Yna, lpg: d.lpg as Yna, power: d.power as Yna,
    members, consent: true,
  };
}

/** The pension a person seems eligible for but does not get, if any. */
export function pensionGap(p: Person): GapKey | null {
  if (p.pension !== 'none') return null;
  if (p.widow && p.age >= 18) return 'pension.widow';
  if (p.disabled) return 'pension.disabled';
  if (p.age >= 60) return 'pension.old';
  return null;
}

export function summarise(f: FamilyInput): FamilySummary {
  const gapPeople: GapPerson[] = [];
  for (const p of f.members) {
    const kind = pensionGap(p);
    if (kind) gapPeople.push({ pid: p.id, name: p.name, age: p.age, kind, follow: p.follow });
  }
  const family: GapKey[] = [];
  const follow: Partial<Record<GapKey, Follow>> = {};
  if (f.ration === 'none') { family.push('card'); follow.card = f.cardFollow; }
  if (f.houseType === 'kutcha') { family.push('house'); follow.house = f.houseFollow; }
  if (f.jobCard !== 'yes' && POOR.includes(f.ration)) { family.push('jobcard'); follow.jobcard = f.jobCard === 'applied' ? 'applied' : 'none'; }
  for (const k of FACILITIES) if (f[k] !== 'yes') { family.push(k); follow[k] = f[k] === 'applied' ? 'applied' : 'none'; }
  const gaps = [...new Set<GapKey>([...gapPeople.map((g) => g.kind), ...family])];
  const [a, b] = f.house.split('/');
  const houseKey = b != null && /^\d+$/.test(a) && /^\d+$/.test(b) ? `${a.padStart(3, '0')}/${b.padStart(4, '0')}` : f.house;
  return {
    ward: f.ward, house: f.house, houseKey, mohalla: f.mohalla, head: f.head,
    size: f.members.length,
    male: f.members.filter((m) => m.sex === 'm').length,
    female: f.members.filter((m) => m.sex === 'f').length,
    ration: f.ration, jobCard: f.jobCard, jobDays: f.jobDays, houseType: f.houseType,
    toilet: f.toilet, tap: f.tap, lpg: f.lpg, power: f.power,
    gaps, gapCount: gapPeople.length + family.length, gapPeople, follow,
  };
}

export const detailOf = (f: FamilyInput): FamilyDetail => ({
  phone: f.phone, janAadhaar4: f.janAadhaar4, rationLast4: f.rationLast4, members: f.members,
});

/**
 * Village counts one family adds to stats/village, as dotted paths under w.<ward>.
 * Saving a family applies tally(new) - tally(old), so the counts stay right without re-reading.
 */
export function tally(s: FamilySummary | null): Record<string, number> {
  if (!s) return {};
  const w = `w.${s.ward}`;
  const t: Record<string, number> = {
    [`${w}.fam`]: 1,
    [`${w}.ppl`]: s.size,
    [`${w}.male`]: s.male,
    [`${w}.female`]: s.female,
    [`${w}.ration.${s.ration}`]: 1,
    [`${w}.house.${s.houseType}`]: 1,
  };
  if (s.jobCard === 'yes') t[`${w}.job`] = 1;
  if (s.jobDays) t[`${w}.jobDays`] = s.jobDays;
  for (const k of FACILITIES) if (s[k] === 'yes') t[`${w}.has.${k}`] = 1;
  for (const g of s.gapPeople) t[`${w}.gap.${g.kind}`] = (t[`${w}.gap.${g.kind}`] ?? 0) + 1;
  for (const k of s.gaps) if (!k.startsWith('pension.')) t[`${w}.gap.${k}`] = 1;
  if (s.gapCount) t[`${w}.gapFam`] = 1;
  return t;
}

/** new - old, without zero entries. */
export function tallyDelta(oldS: FamilySummary | null, newS: FamilySummary | null): Record<string, number> {
  const a = tally(oldS);
  const b = tally(newS);
  const out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (b[k] ?? 0) - (a[k] ?? 0);
    if (d) out[k] = d;
  }
  return out;
}

const RATION_HI: Record<Ration, string> = { aay: 'AAY', bpl: 'BPL', sbpl: 'राज्य BPL', nfsa: 'NFSA', apl: 'APL', none: 'कार्ड नहीं' };

/** What changed, in a few Hindi words, for the activity log and the family history. */
export function changeText(a: FamilyInput | null, b: FamilyInput): string {
  if (!a) return `जोड़ा (${b.members.length} सदस्य)`;
  const out: string[] = [];
  if (a.ward !== b.ward || a.house !== b.house || a.mohalla !== b.mohalla) out.push('पता');
  if (a.head !== b.head) out.push('मुखिया');
  if (a.phone !== b.phone) out.push('मोबाइल');
  if (a.janAadhaar4 !== b.janAadhaar4) out.push('जन आधार');
  if (a.ration !== b.ration) out.push(`राशन ${RATION_HI[a.ration]} → ${RATION_HI[b.ration]}`);
  else if (a.rationLast4 !== b.rationLast4 || a.cardFollow !== b.cardFollow) out.push('राशन कार्ड');
  if (a.jobCard !== b.jobCard) out.push('जॉब कार्ड');
  else if (a.jobDays !== b.jobDays) out.push(`जॉब कार्ड दिन ${a.jobDays ?? 0} → ${b.jobDays ?? 0}`);
  if (a.houseType !== b.houseType || a.houseFollow !== b.houseFollow) out.push('मकान');
  const fac: Record<Facility, string> = { toilet: 'शौचालय', tap: 'नल', lpg: 'गैस', power: 'बिजली' };
  for (const k of FACILITIES) if (a[k] !== b[k]) out.push(fac[k]);
  if (a.members.length !== b.members.length) out.push(`सदस्य ${a.members.length} → ${b.members.length}`);
  else if (JSON.stringify(a.members) !== JSON.stringify(b.members)) out.push('सदस्य');
  return out.length ? `बदला: ${out.join(', ')}` : 'सेव किया (कोई बदलाव नहीं)';
}

const GAP_HI: Record<GapKey, string> = {
  'pension.old': 'वृद्धावस्था पेंशन', 'pension.widow': 'विधवा पेंशन', 'pension.disabled': 'दिव्यांग पेंशन',
  card: 'राशन कार्ड', house: 'PM आवास', jobcard: 'जॉब कार्ड', toilet: 'शौचालय', tap: 'नल कनेक्शन', lpg: 'गैस कनेक्शन', power: 'बिजली',
};
const FOLLOW_HI: Record<Follow, string> = { none: 'अभी कुछ नहीं', applied: 'आवेदन करवाया', sanctioned: 'स्वीकृत' };

/**
 * The family with the follow-up of one gap changed, or null when that gap is not open for it
 * (the person or the gap is gone, or "sanctioned" for a gap that only has applied / not).
 * Job card and facility gaps keep the follow-up in the value itself: "applied" or "no".
 */
export function withFollow(f: FamilyInput, kind: GapKey, pid: string | null, follow: Follow): FamilyInput | null {
  if (kind.startsWith('pension.')) {
    const i = f.members.findIndex((m) => m.id === pid);
    if (i < 0 || pensionGap(f.members[i]) !== kind) return null;
    const members = f.members.slice();
    members[i] = { ...members[i], follow };
    return { ...f, members };
  }
  if (!summarise(f).gaps.includes(kind)) return null;
  if (kind === 'card') return { ...f, cardFollow: follow };
  if (kind === 'house') return { ...f, houseFollow: follow };
  if (follow === 'sanctioned') return null;
  const v: Yna = follow === 'applied' ? 'applied' : 'no';
  return kind === 'jobcard' ? { ...f, jobCard: v } : { ...f, [kind]: v } as FamilyInput;
}

export const followChangeText = (kind: GapKey, name: string | null, follow: Follow) =>
  `फॉलो-अप: ${GAP_HI[kind]}${name ? ` (${name})` : ''} → ${FOLLOW_HI[follow]}`;

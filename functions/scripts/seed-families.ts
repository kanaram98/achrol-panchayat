// DUMMY village register for the emulator seed: 11 wards and ~1,180 surveyed families made by a
// fixed pseudo-random generator, so every seed gives the same data. First names only (no
// surnames, no caste), last-4 digits only, as the real register stores them.
import {
  summarise, detailOf, tally,
  type FamilyInput, type Person, type Ration, type Yna, type House, type Pension, type Follow, type FamilySummary, type FamilyDetail,
} from '../src/lib/family.js';

let s = 20261213;
const rnd = () => {   // mulberry32
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
const chance = (p: number) => rnd() < p;
function weighted<T extends string>(w: Record<T, number>): T {
  let r = rnd() * Object.values<number>(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w) as [T, number][]) { if ((r -= v) < 0) return k; }
  return Object.keys(w)[0] as T;
}
const digits4 = () => String(int(0, 9999)).padStart(4, '0');
let pidN = 0;
const pid = () => `p${(++pidN).toString(36).padStart(4, '0')}`;

const MALE = ['रामकिशन', 'सुरेश', 'मुकेश', 'गोपाल', 'हरिओम', 'मोहनलाल', 'छोटूराम', 'रामस्वरूप', 'कैलाश', 'दिनेश', 'महेंद्र', 'राजेश',
  'विनोद', 'अशोक', 'प्रकाश', 'बाबूलाल', 'जगदीश', 'सत्यनारायण', 'ओमप्रकाश', 'राकेश', 'अब्दुल रशीद', 'सलीम', 'इरफ़ान', 'अनिल', 'सुनील',
  'पवन', 'लालचंद', 'शंकर', 'गणेश', 'हनुमान सहाय', 'रमेश', 'नरेंद्र', 'भगवान सहाय', 'किशनलाल', 'देवकरण'];
const FEMALE = ['कमला देवी', 'शांति देवी', 'गीता', 'सरोज देवी', 'सुगनी देवी', 'फ़ातिमा बी', 'पूजा', 'सुनीता', 'अनीता', 'मंजू', 'रेखा',
  'ममता', 'कविता', 'भगवानी देवी', 'गुड्डी देवी', 'प्रेम देवी', 'संतोष', 'लक्ष्मी', 'सीमा', 'रुकसाना', 'कांता देवी', 'मीरा', 'सावित्री'];
const KIDS_M = ['रोहित', 'विकास', 'सोनू', 'मोनू', 'दीपक', 'आकाश', 'अजय', 'राहुल', 'अमन', 'करण'];
const KIDS_F = ['अंशु', 'प्रिया', 'आरती', 'नेहा', 'काजल', 'खुशी', 'पायल', 'निशा', 'सोनम', 'तनु'];

/** Surveyed families per ward (design/prototype/admin-dash-village.html). */
const SURVEYED = [101, 131, 112, 150, 112, 104, 104, 110, 97, 101, 62];
/** Families and people in panchayat records. */
const RECORDS = [
  [128, 668], [162, 842], [141, 731], [176, 921], [158, 824], [149, 779], [132, 690], [139, 724], [171, 893], [127, 662], [137, 716],
];
const AREAS = [
  'मंदिर वाली गली · शिव चौक', 'स्कूल वाली गली · पुरानी आबादी', 'मुख्य बाज़ार · सब्ज़ी मंडी', 'तालाब के पास · शिव मंदिर से स्कूल तक',
  'मुख्य बाज़ार · कुम्हार मोहल्ला · बस स्टैंड के पास · सरकारी अस्पताल रोड', 'पुराना कुआं · खेत वाली ढाणी', 'नई आबादी · गौशाला मोड़',
  'गौशाला रोड · ईदगाह के पास', 'पानी की टंकी के पास · नया मोहल्ला', 'खेल मैदान के पास · पटवार घर', 'ढाणी रोड · दूर की ढाणियां',
];
const STREETS = ['मंदिर वाली गली', 'स्कूल वाली गली', 'मुख्य बाज़ार', 'तालाब के पास', 'कुम्हार मोहल्ला', 'पुराना कुआं',
  'नई आबादी', 'गौशाला रोड', 'पानी की टंकी के पास', 'खेल मैदान के पास', 'ढाणी रोड'];

export interface WardSeed {
  areas: string;
  records: { families: number; population: number };
  facilities: { kind: string; count: number; bad: number; note: string | null }[];
}

function wardSeed(i: number): WardSeed {
  const [families, population] = RECORDS[i];
  const hp = int(3, 7);
  const sl = int(25, 45);
  const facilities: WardSeed['facilities'] = [
    { kind: 'handpump', count: hp, bad: i === 4 ? 1 : chance(0.3) ? 1 : 0, note: i === 4 ? 'बस स्टैंड वाला ख़राब' : null },
    { kind: 'streetlight', count: i === 4 ? 38 : sl, bad: i === 4 ? 3 : int(0, 4), note: null },
    { kind: 'tank', count: 1, bad: 0, note: '50,000 लीटर' },
    { kind: 'anganwadi', count: chance(0.6) || i === 4 ? 1 : 0, bad: 0, note: i === 4 ? '42 बच्चे' : null },
  ];
  if ([0, 4, 8].includes(i)) facilities.push({ kind: 'school', count: 1, bad: 0, note: 'राजकीय प्राथमिक विद्यालय' });
  return { areas: AREAS[i], records: { families, population }, facilities };
}

function person(name: string, rel: string, sex: 'm' | 'f', age: number, extra: Partial<Person> = {}): Person {
  return {
    id: pid(), name, rel, sex, age, aadhaar4: chance(0.92) ? digits4() : null,
    widow: false, disabled: false, pension: 'none', follow: 'none', note: null, ...extra,
  };
}

function elderPension(p: Person): Person {
  const eligible = p.age >= 60 || p.widow || p.disabled;
  if (!eligible) return p;
  if (chance(0.7)) p.pension = p.widow ? 'widow' : p.disabled ? 'disabled' : 'old';
  else p.follow = weighted<Follow>({ none: 70, applied: 23, sanctioned: 7 });
  return p;
}

function randomFamily(ward: number, house: string): FamilyInput {
  const ration = weighted<Ration>({ aay: 8, bpl: 21, sbpl: 6, nfsa: 26, apl: 33, none: 6 });
  const poor = ['aay', 'bpl', 'sbpl'].includes(ration);
  const headMale = chance(0.86);
  const headAge = int(28, 72);
  const head = person(headMale ? pick(MALE) : pick(FEMALE), 'मुखिया', headMale ? 'm' : 'f', headAge,
    headMale ? {} : { widow: chance(0.6) });
  const members: Person[] = [elderPension(head)];
  if (headMale && chance(0.85)) members.push(elderPension(person(pick(FEMALE), 'पत्नी', 'f', Math.max(20, headAge - int(1, 6)))));
  const kids = int(0, 4);
  for (let k = 0; k < kids; k++) {
    const boy = chance(0.5);
    const age = Math.max(0, headAge - int(20, 32));
    members.push(person(pick(boy ? (age > 18 ? MALE : KIDS_M) : (age > 18 ? FEMALE : KIDS_F)), boy ? 'पुत्र' : 'पुत्री', boy ? 'm' : 'f', age));
  }
  if (headAge < 50 && chance(0.35)) {
    const mother = chance(0.7);
    members.push(elderPension(person(pick(mother ? FEMALE : MALE), mother ? 'मां' : 'पिता', mother ? 'f' : 'm', int(62, 86),
      { widow: mother && chance(0.6) })));
  }
  for (const m of members) if (chance(0.015)) { m.disabled = true; elderPension(m); }
  const yna = (no: number, applied: number): Yna => weighted<Yna>({ yes: 100 - no - applied, no, applied });
  const jobCard: Yna = chance(poor ? 0.75 : 0.45) ? 'yes' : chance(0.08) ? 'applied' : 'no';
  const houseType = weighted<House>({ pakka: 89, kutcha: 7.5, pmay: 3.5 });
  return {
    ward, house, mohalla: STREETS[ward - 1], head: head.name,
    phone: chance(0.72) ? `9${int(100000000, 899999999)}` : null,
    janAadhaar4: chance(0.9) ? digits4() : null,
    ration, rationLast4: ration === 'none' ? null : digits4(),
    jobCard, jobDays: jobCard === 'yes' ? int(0, 100) : null,
    houseType, houseFollow: houseType === 'kutcha' && chance(0.3) ? 'applied' : 'none',
    cardFollow: ration === 'none' && chance(0.3) ? 'applied' : 'none',
    toilet: yna(4.5, 0.5), tap: yna(15, 3), lpg: yna(6.5, 1), power: yna(1, 0),
    members, consent: true,
  };
}

/** The family the designs show (design/prototype/admin-family.html), so tests can find it. */
function ramkishan(): FamilyInput {
  const p = (name: string, rel: string, sex: 'm' | 'f', age: number, aadhaar4: string, extra: Partial<Person> = {}): Person =>
    ({ id: pid(), name, rel, sex, age, aadhaar4, widow: false, disabled: false, pension: 'none' as Pension, follow: 'none' as Follow, note: null, ...extra });
  return {
    ward: 5, house: '5/112', mohalla: 'कुम्हार मोहल्ला, गली नं. 3', head: 'रामकिशन', phone: '9829012312',
    janAadhaar4: '3826', ration: 'bpl', rationLast4: '7781', jobCard: 'yes', jobDays: 38,
    houseType: 'pakka', houseFollow: 'none', cardFollow: 'none', toilet: 'yes', tap: 'applied', lpg: 'yes', power: 'yes',
    members: [
      p('रामकिशन', 'मुखिया', 'm', 56, '4417', { note: 'खेती · मज़दूरी' }),
      p('कमला देवी', 'पत्नी', 'f', 52, '0932'),
      p('सुरेश', 'पुत्र', 'm', 29, '6610', { note: 'मनरेगा मज़दूर' }),
      p('पूजा', 'पुत्रवधू', 'f', 26, '2275'),
      p('अंशु', 'पोती', 'f', 4, '8013', { note: 'आंगनवाड़ी में' }),
      p('भगवानी देवी', 'मां', 'f', 78, '5561', { widow: true }),
    ],
    consent: true,
  };
}

export interface FamilySeed { id: string; input: FamilyInput; summary: FamilySummary; detail: FamilyDetail; by: 'u-ramesh' | 'u-vikas'; daysAgo: number }

export function villageSeed() {
  const wards = SURVEYED.map((_, i) => wardSeed(i));
  const families: FamilySeed[] = [];
  SURVEYED.forEach((count, i) => {
    const ward = i + 1;
    const total = RECORDS[i][0];
    // house numbers 1..total; the surveyed ones spread across them
    const numbers = Array.from({ length: total }, (_, k) => k + 1).sort(() => rnd() - 0.5).slice(0, count);
    if (ward === 5 && !numbers.includes(112)) numbers[0] = 112;
    numbers.sort((a, b) => a - b);
    for (const n of numbers) {
      const house = `${ward}/${String(n).padStart(3, '0')}`;
      const input = ward === 5 && n === 112 ? ramkishan() : randomFamily(ward, house);
      if (ward === 5 && n === 112) input.house = '5/112';
      families.push({
        id: `f-${ward}-${String(n).padStart(3, '0')}`, input, summary: summarise(input), detail: detailOf(input),
        by: chance(0.55) ? 'u-ramesh' : 'u-vikas', daysAgo: int(0, 40),
      });
    }
  });
  // stats/village: the same counts saveFamily keeps up
  const stats: Record<string, Record<string, unknown>> = {};
  for (const f of families) {
    for (const [path, n] of Object.entries(tally(f.summary))) {
      const keys = path.split('.').slice(1);   // drop "w"
      let o = stats as Record<string, unknown>;
      for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;
      const last = keys[keys.length - 1];
      o[last] = ((o[last] as number) ?? 0) + n;
    }
  }
  return { wards, families, stats };
}

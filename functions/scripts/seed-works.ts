// DUMMY works and budget for the seed, in the shape works.ts writes (docs/03-database-schema.md#worksid).
// 14 works (6 done, 5 ongoing, 3 sanctioned); money adds up: received ₹62.4 lakh from 6 instalments,
// work payments ₹26.9 lakh, other spending ₹11.8 lakh, balance ₹23.7 lakh.
import { Timestamp } from 'firebase-admin/firestore';

type Fund = 'fc15' | 'mgnrega' | 'sfc' | 'mla';
type Stage = 'proposal' | 'sanctioned' | 'order' | 'ongoing' | 'done' | 'paid';
type Head = 'honorarium' | 'electricity' | 'repairs' | 'office';
const STAGES: Stage[] = ['proposal', 'sanctioned', 'order', 'ongoing', 'done', 'paid'];
const FUND_TEXT: Record<Fund, { hi: string; en: string }> = {
  fc15: { hi: '15वां वित्त आयोग', en: '15th Finance Commission' },
  mgnrega: { hi: 'मनरेगा', en: 'MGNREGA' },
  sfc: { hi: 'राज्य वित्त आयोग', en: 'State Finance Commission' },
  mla: { hi: 'विधायक निधि', en: 'MLA fund' },
};
const STAGE_TEXT: Record<Stage, (lakh: number) => { hi: string; en: string }> = {
  proposal: () => ({ hi: 'ग्राम सभा में प्रस्ताव पास', en: 'Proposal passed in the Gram Sabha' }),
  sanctioned: (l) => ({ hi: `₹${l.toFixed(2)} लाख स्वीकृत`, en: `₹${l.toFixed(2)} lakh sanctioned` }),
  order: () => ({ hi: 'कार्यादेश जारी', en: 'Work order issued' }),
  ongoing: () => ({ hi: 'काम शुरू हुआ', en: 'Work started' }),
  done: () => ({ hi: 'काम पूरा हुआ', en: 'Work completed' }),
  paid: () => ({ hi: 'अंतिम भुगतान हुआ', en: 'Final payment made' }),
};
const STAGE_HI: Record<Stage, string> = { proposal: 'प्रस्ताव', sanctioned: 'स्वीकृत', order: 'कार्यादेश', ongoing: 'काम चालू', done: 'पूर्ण', paid: 'अंतिम भुगतान' };
const statusOf = (s: Stage) => (s === 'ongoing' ? 'ongoing' : s === 'done' || s === 'paid' ? 'completed' : 'planned');

const VDO = 'रमेश कुमार';
const MG = 'विकास यादव';

interface Spec {
  id: string; title: string; en?: string; desc?: string; wards: number[]; kind: string; fund: Fund; lakh: number;
  stage: Stage; days: Partial<Record<Stage, number>>; end?: number; sanctionNo?: string; place?: string; agency?: string;
  contractor?: string; supervisor?: string; complaints?: string[];
  progress?: [number, number, string?][];          // [days ago, %, note]
  pay?: [number, string, number, string?][];        // [days ago, label, lakh, to]
  photos?: { before: number; after: number };
}

export function worksSeed(fy: string, at: (dayOffset: number, hour?: number) => Timestamp, year: number) {
  const L = (n: number) => Math.round(n * 100000);
  const specs: Spec[] = [
    { id: 'w1', title: 'सीसी सड़क — मंदिर से स्कूल तक', en: 'CC road: temple to school', wards: [4], kind: 'road', fund: 'fc15', lakh: 8.5, stage: 'ongoing',
      desc: '320 मीटर लंबी, 3.5 मीटर चौड़ी सीमेंट की सड़क, ताकि बारिश में बच्चे कीचड़ से होकर स्कूल न जाएं।',
      days: { proposal: -120, sanctioned: -102, order: -76, ongoing: -70 }, end: 49, sanctionNo: '112/2026', place: 'शिव मंदिर से राजकीय विद्यालय तक',
      contractor: 'श्री श्याम कंस्ट्रक्शन', supervisor: `${VDO} (VDO)`, complaints: [`ACH-${year}-0034`],
      progress: [[-55, 30], [-35, 60], [-8, 70, 'मंदिर वाला हिस्सा तैयार']],
      pay: [[-54, 'पहली (सामग्री)', 2.5, 'श्री श्याम कंस्ट्रक्शन'], [-15, 'दूसरी (माप पुस्तिका)', 3.1, 'श्री श्याम कंस्ट्रक्शन']], photos: { before: 1, after: 2 } },
    { id: 'w2', title: 'तालाब गहरीकरण', en: 'Pond deepening', wards: [6], kind: 'pond', fund: 'mgnrega', lakh: 9.8, stage: 'ongoing',
      desc: 'मनरेगा में पुराने तालाब की खुदाई, ताकि बारिश का पानी जमा हो और कुओं का जलस्तर बढ़े।',
      days: { proposal: -150, sanctioned: -130, order: -100, ongoing: -95 }, end: 30, sanctionNo: 'MG/2026/044', place: 'पुराना तालाब, वार्ड 6',
      agency: 'ग्राम पंचायत (मनरेगा)', supervisor: `${MG} (रोज़गार सहायक)`,
      progress: [[-60, 25], [-30, 45], [-10, 55]],
      pay: [[-80, 'मज़दूरी — पहला पखवाड़ा', 1.9, 'मनरेगा श्रमिक (खाते में)'], [-45, 'मज़दूरी — दूसरा पखवाड़ा', 1.8, 'मनरेगा श्रमिक (खाते में)'], [-12, 'सामग्री', 1.4, 'सामग्री विक्रेता']] },
    { id: 'w3', title: 'पक्की नाली — मुख्य बाज़ार', en: 'Pucca drain: main market', wards: [2], kind: 'drain', fund: 'sfc', lakh: 4.2, stage: 'ongoing',
      days: { proposal: -140, sanctioned: -118, order: -90, ongoing: -84 }, end: -5, sanctionNo: '98/2026', place: 'मुख्य बाज़ार, बस स्टैंड से चौपाल तक',
      contractor: 'मां दुर्गा बिल्डर्स', supervisor: `${VDO} (VDO)`,
      progress: [[-40, 20], [-21, 35]], pay: [[-60, 'पहली (सामग्री)', 1.3, 'मां दुर्गा बिल्डर्स']] },
    { id: 'w9', title: 'नाली ढकना — कुम्हार मोहल्ला', en: 'Covering the drain: potters’ lane', wards: [5], kind: 'drain', fund: 'sfc', lakh: 1.8, stage: 'ongoing',
      days: { proposal: -80, sanctioned: -60, order: -40, ongoing: -30 }, end: 40, sanctionNo: '131/2026', place: 'कुम्हार मोहल्ला, गली नं. 3',
      contractor: 'मां दुर्गा बिल्डर्स', supervisor: `${VDO} (VDO)`, progress: [[-12, 40]], pay: [[-14, 'पहली (सामग्री)', 0.6, 'मां दुर्गा बिल्डर्स']] },
    { id: 'w4', title: 'आंगनवाड़ी भवन की छत मरम्मत', en: 'Anganwadi roof repair', wards: [9], kind: 'building', fund: 'sfc', lakh: 1.6, stage: 'ongoing',
      days: { proposal: -100, sanctioned: -88, order: -70, ongoing: -62 }, end: 10, sanctionNo: '104/2026', contractor: 'राजेश मिस्त्री',
      progress: [[-30, 50], [-6, 80, 'छत की ढलाई हो गई']], pay: [[-28, 'पहली किस्त', 1.0, 'राजेश मिस्त्री']] },
    { id: 'w8', title: 'LED स्ट्रीट लाइट (40)', en: 'LED street lights (40)', wards: [], kind: 'light', fund: 'fc15', lakh: 2.6, stage: 'sanctioned',
      desc: 'मुख्य रास्तों पर 40 नई LED स्ट्रीट लाइट।', days: { proposal: -70, sanctioned: -45 }, end: 60, sanctionNo: '125/2026' },
    { id: 'w10', title: 'आंगनवाड़ी केंद्र — चारदीवारी', en: 'Anganwadi centre boundary wall', wards: [5], kind: 'building', fund: 'sfc', lakh: 1.95, stage: 'sanctioned',
      desc: 'वार्ड 5 के आंगनवाड़ी केंद्र के चारों ओर 1.2 मीटर ऊंची दीवार और लोहे का गेट, ताकि बच्चे सड़क पर न जाएं।',
      days: { proposal: -20, sanctioned: -3 }, end: 77, sanctionNo: '138/2026' },
    { id: 'w11', title: 'पानी की टंकी — सफाई व मरम्मत', en: 'Water tank cleaning and repair', wards: [8], kind: 'water', fund: 'fc15', lakh: 1.4, stage: 'order',
      days: { proposal: -50, sanctioned: -30, order: -6 }, end: 30, sanctionNo: '133/2026', contractor: 'जल सेवा एजेंसी' },
    { id: 'w5', title: 'सामुदायिक भवन मरम्मत', en: 'Community hall repair', wards: [1], kind: 'building', fund: 'fc15', lakh: 3.1, stage: 'paid',
      days: { proposal: -230, sanctioned: -210, order: -190, ongoing: -180, done: -23, paid: -15 }, sanctionNo: '61/2026', contractor: 'श्री श्याम कंस्ट्रक्शन',
      progress: [[-120, 50]], pay: [[-150, 'पहली किस्त', 1.5, 'श्री श्याम कंस्ट्रक्शन'], [-15, 'अंतिम किस्त', 1.55, 'श्री श्याम कंस्ट्रक्शन']], photos: { before: 1, after: 1 } },
    { id: 'w6', title: 'नए हैंडपंप (3 स्थान)', en: 'New hand pumps (3 places)', wards: [7, 9, 10], kind: 'water', fund: 'mla', lakh: 2.4, stage: 'done',
      days: { proposal: -200, sanctioned: -190, order: -170, ongoing: -160, done: -41 }, sanctionNo: 'MLA/2026/07', agency: 'जन स्वास्थ्य अभियांत्रिकी विभाग',
      pay: [[-120, 'पहली किस्त', 1.2, 'बोरवेल एजेंसी'], [-40, 'दूसरी किस्त', 1.18, 'बोरवेल एजेंसी']] },
    { id: 'w7', title: 'श्मशान घाट तक खड़ंजा', en: 'Brick road to the cremation ground', wards: [11], kind: 'road', fund: 'mgnrega', lakh: 3.6, stage: 'paid',
      days: { proposal: -240, sanctioned: -225, order: -210, ongoing: -200, done: -60, paid: -50 }, sanctionNo: 'MG/2026/012', agency: 'ग्राम पंचायत (मनरेगा)',
      supervisor: `${MG} (रोज़गार सहायक)`, pay: [[-170, 'मज़दूरी', 1.8, 'मनरेगा श्रमिक (खाते में)'], [-120, 'मज़दूरी', 1.2, 'मनरेगा श्रमिक (खाते में)'], [-50, 'सामग्री', 0.55, 'ईंट भट्टा']],
      photos: { before: 1, after: 1 } },
    { id: 'w12', title: 'पाइपलाइन विस्तार — वार्ड 3', en: 'Pipeline extension: ward 3', wards: [3], kind: 'water', fund: 'fc15', lakh: 1.2, stage: 'done',
      days: { proposal: -180, sanctioned: -165, order: -150, ongoing: -140, done: -90 }, sanctionNo: '77/2026', pay: [[-100, 'पूरा भुगतान', 1.19, 'जल सेवा एजेंसी']] },
    { id: 'w13', title: 'स्कूल की चारदीवारी मरम्मत', en: 'School boundary wall repair', wards: [10], kind: 'building', fund: 'sfc', lakh: 0.8, stage: 'done',
      days: { proposal: -150, sanctioned: -130, order: -118, ongoing: -110, done: -75 }, sanctionNo: '83/2026', pay: [[-74, 'पूरा भुगतान', 0.78, 'राजेश मिस्त्री']] },
    { id: 'w14', title: 'नाला सफाई — वार्ड 8', en: 'Drain clearing: ward 8', wards: [8], kind: 'drain', fund: 'mgnrega', lakh: 2.4, stage: 'paid',
      days: { proposal: -210, sanctioned: -200, order: -190, ongoing: -180, done: -130, paid: -120 }, sanctionNo: 'MG/2026/021', agency: 'ग्राम पंचायत (मनरेगा)',
      pay: [[-160, 'मज़दूरी', 1.2, 'मनरेगा श्रमिक (खाते में)'], [-125, 'मज़दूरी व सामग्री', 1.15, 'मनरेगा श्रमिक (खाते में)']] },
  ];

  const photoFiles: { path: string; label: string; tone: number }[] = [];
  const works = specs.map((s) => {
    const stageAt = Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, at(d as number, 11)]));
    const timeline: { at: Timestamp; text: { hi: string; en?: string } }[] = [];
    const log: { at: number; by: string; text: string }[] = [];
    for (const st of STAGES) {
      const d = s.days[st];
      if (d == null) continue;
      timeline.push({ at: at(d, 11), text: STAGE_TEXT[st](s.lakh) });
      log.push({ at: at(d, 11).toMillis(), by: st === 'proposal' ? VDO : s.fund === 'mgnrega' ? MG : VDO,
        text: st === 'proposal' ? `जोड़ा — ₹${s.lakh.toFixed(2)} लाख, प्रस्ताव` : `बदला: चरण → ${STAGE_HI[st]}` });
    }
    let last = 0;
    for (const [d, pct, note] of s.progress ?? []) {
      timeline.push({ at: at(d, 16), text: { hi: `${pct}% काम पूरा${note ? ` — ${note}` : ''}`, en: `${pct}% done${note ? ` — ${note}` : ''}` } });
      log.push({ at: at(d, 16).toMillis(), by: s.fund === 'mgnrega' ? MG : VDO, text: `बदला: प्रगति ${last}% → ${pct}%` });
      last = pct;
    }
    const payments = (s.pay ?? []).map(([d, label, lakh, to], i) => ({ id: `${s.id}p${i + 1}`, at: at(d, 12).toMillis(), label, to: to ?? null, amount: L(lakh), by: VDO }));
    for (const p of payments) log.push({ at: p.at, by: p.by, text: `किस्त ₹${(p.amount / 100000).toFixed(2)} लाख — ${p.label}` });
    timeline.sort((a, b) => b.at.toMillis() - a.at.toMillis());
    log.sort((a, b) => b.at - a.at);
    const spent = payments.reduce((t, p) => t + p.amount, 0);
    const done = s.stage === 'done' || s.stage === 'paid';
    const photos = { before: [] as string[], after: [] as string[] };
    for (let i = 0; i < (s.photos?.before ?? 0); i++) {
      const path = `public/works/${s.id}/seed-before-${i}.svg`;
      photos.before.push(path);
      photoFiles.push({ path, label: 'पहले', tone: 0 });
    }
    for (let i = 0; i < (s.photos?.after ?? 0); i++) {
      const path = `public/works/${s.id}/seed-after-${i}.svg`;
      photos.after.push(path);
      photoFiles.push({ path, label: done ? 'बाद' : 'अभी', tone: i + 1 });
    }
    const updated = at(Math.max(...Object.values(s.days), ...(s.progress ?? []).map((p) => p[0]), ...(s.pay ?? []).map((p) => p[0])), 17);
    return {
      id: s.id,
      doc: {
        fy, title: s.en ? { hi: s.title, en: s.en } : { hi: s.title }, description: s.desc ? { hi: s.desc } : null, wards: s.wards, kind: s.kind,
        fund: s.fund, fundSource: FUND_TEXT[s.fund], sanctionedAmount: L(s.lakh), spentAmount: spent,
        progress: done ? 100 : last, stage: s.stage, status: statusOf(s.stage), stageDates: stageAt,
        sanctionNo: s.sanctionNo ?? null, agency: s.agency ?? null, place: s.place ?? null,
        startDate: s.days.ongoing != null ? at(s.days.ongoing, 9) : null,
        endDate: done ? at(s.days.done!, 17) : s.end != null ? at(s.end, 17) : null,
        photos, timeline, visible: true, createdAt: at(s.days.proposal!, 11), updatedAt: updated, updatedBy: 'seed',
      },
      priv: { contractor: s.contractor ?? null, supervisor: s.supervisor ?? null, complaints: s.complaints ?? [], payments, log, updatedAt: updated },
    };
  });

  // ---------- budget ----------
  const receipts = ([
    [-184, 'fc15', 14.0, 'अनटाइड'], [-161, 'sfc', 7.25, 'पहली किस्त'], [-134, 'mgnrega', 16.2, 'मज़दूरी व सामग्री (कुल)'],
    [-86, 'fc15', 14.0, 'टाइड — पानी व स्वच्छता'], [-52, 'sfc', 7.25, 'दूसरी किस्त'], [-33, 'mla', 3.7, 'हैंडपंप व सामुदायिक भवन'],
  ] as [number, Fund, number, string][]).map(([d, fund, lakh, note], i) => ({ id: `r${i + 1}`, at: at(d, 12).toMillis(), fund, amount: L(lakh), note, by: VDO }));
  const expenses = ([
    [-170, 'sfc', 'honorarium', 1.2, 'सफाई कर्मी (4)', 'अप्रैल–जून'], [-80, 'sfc', 'honorarium', 1.2, 'सफाई कर्मी (4)', 'जुलाई–सितंबर'],
    [-10, 'sfc', 'honorarium', 1.2, 'सफाई कर्मी (4)', 'अक्टूबर–दिसंबर'], [-125, 'sfc', 'honorarium', 1.2, 'चौकीदार व पंप चालक', 'छह माह'],
    [-150, 'fc15', 'electricity', 0.9, 'बिजली विभाग', 'स्ट्रीट लाइट — अप्रैल–जून'], [-60, 'fc15', 'electricity', 1.0, 'बिजली विभाग', 'स्ट्रीट लाइट — जुलाई–सितंबर'],
    [-5, 'fc15', 'electricity', 1.0, 'बिजली विभाग', 'स्ट्रीट लाइट — अक्टूबर–नवंबर'],
    [-140, 'fc15', 'repairs', 0.8, 'हैंडपंप मिस्त्री', 'हैंडपंप मरम्मत (9)'], [-70, 'fc15', 'repairs', 0.7, 'हैंडपंप मिस्त्री', 'हैंडपंप मरम्मत (7)'],
    [-20, 'fc15', 'repairs', 0.6, 'राजेश मिस्त्री', 'पंचायत भवन की टूट-फूट'],
    [-160, 'sfc', 'office', 1.2, 'स्टेशनरी विक्रेता', 'कार्यालय सामग्री व कंप्यूटर'], [-40, 'sfc', 'office', 0.8, 'विभिन्न', 'ग्राम सभा आयोजन व अन्य'],
  ] as [number, Fund, Head, number, string, string][]).map(([d, fund, head, lakh, payee, note], i) => ({ id: `e${i + 1}`, at: at(d, 12).toMillis(), fund, head, payee, amount: L(lakh), note, by: VDO }));

  const src: Record<string, { received: number; spent: number }> = {};
  const add = (fund: string, k: 'received' | 'spent', n: number) => { src[fund] ??= { received: 0, spent: 0 }; src[fund][k] += n; };
  for (const r of receipts) add(r.fund, 'received', r.amount);
  for (const e of expenses) add(e.fund, 'spent', e.amount);
  for (const w of works) if (w.doc.spentAmount) add(w.doc.fund, 'spent', w.doc.spentAmount);
  const other: Record<string, number> = {};
  for (const e of expenses) other[e.head] = (other[e.head] ?? 0) + e.amount;
  const budget = {
    fy, visible: true, src, other,
    worksSpent: works.reduce((t, w) => t + w.doc.spentAmount, 0),
    otherSpent: expenses.reduce((t, e) => t + e.amount, 0),
    receiptCount: receipts.length, mgnregaPersonDays: 11240, createdAt: at(-200), updatedAt: at(-5), updatedBy: 'seed',
  };
  const ledger = {
    receipts, expenses,
    log: [...receipts.map((r) => ({ at: r.at, by: r.by, text: `प्राप्त ₹${(r.amount / 100000).toFixed(2)} लाख — ${FUND_TEXT[r.fund].hi}, ${r.note}` })),
      ...expenses.map((e) => ({ at: e.at, by: e.by, text: `खर्च ₹${(e.amount / 100000).toFixed(2)} लाख — ${e.note}` }))].sort((a, b) => b.at - a.at),
    updatedAt: at(-5),
  };
  return { works, budget, ledger, photoFiles };
}

/** A plain placeholder "photo" for a work: a scene tint with its label. */
export function workPhotoSvg(label: string, tone: number): string {
  const sky = ['#cfd8dc', '#bfe0f2', '#c8e6c9'][tone % 3];
  const ground = ['#8d6e63', '#a1887f', '#9e9e9e'][tone % 3];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260">
<rect width="400" height="260" fill="${sky}"/><rect y="150" width="400" height="110" fill="${ground}"/>
<path d="M0 190 L400 160 L400 200 L0 240z" fill="#d7ccc8" fill-opacity=".8"/>
<text x="380" y="136" text-anchor="end" font-family="sans-serif" font-size="20" fill="#263238">${label} (डमी)</text></svg>`;
}

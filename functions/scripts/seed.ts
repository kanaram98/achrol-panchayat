/**
 * Seeds DUMMY data into the local Firestore emulator, in the exact shape of
 * docs/03-database-schema.md. Refuses to run against a real project.
 *
 *   npm run seed                 # box open
 *   npm run seed -- --box=closed # box closed (to see the closed screen)
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, type WriteBatch } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getAuth } from 'firebase-admin/auth';
import sharp from 'sharp';
import { villageSeed } from './seed-families.js';
import { worksSeed, workPhotoSvg } from './seed-works.js';

const PROJECT = 'demo-achrol-panchayat';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= '127.0.0.1:9199';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.GCLOUD_PROJECT = PROJECT;
if (!PROJECT.startsWith('demo-')) throw new Error('Seed only runs against a demo-* emulator project');

initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` });
const db = getFirestore();

const boxClosed = process.argv.includes('--box=closed');
const SEED_UID = 'u-pradhan';

// ---------- time helpers (local time) ----------
const now = new Date();
// "Today" times are placed relative to now (13:00 = now), so nothing seeded today lies in the future.
function at(dayOffset: number, hour = 10, minute = 0): Timestamp {
  if (dayOffset === 0) return Timestamp.fromMillis(now.getTime() - ((13 - hour) * 60 - minute) * 60_000);
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return Timestamp.fromDate(d);
}
const nowTs = Timestamp.fromDate(now);
const hi = (text: string, en?: string) => (en ? { hi: text, en } : { hi: text });
// Seeded records are stamped "seed", so the emulator's activity triggers don't log them as someone's edit.
const stamp = { updatedAt: nowTs, updatedBy: 'seed' };

// ---------- settings ----------
const closesAt = new Date(now.getTime() + 5 * 3600_000);
closesAt.setMinutes(0, 0, 0);
const box = boxClosed
  ? {
      isOpen: false, sessionId: null, openedAt: null, openedBy: null, closesAt: null, message: null,
      nextOpening: hi('अगली बार लगभग 18 दिसंबर को खुलने की संभावना', 'Expected to open around 18 December'),
      lastClosedAt: at(-3, 17), updatedAt: nowTs,
    }
  : {
      isOpen: true, sessionId: `S-${now.toISOString().slice(0, 10)}`,
      openedAt: at(0, 10), openedBy: { uid: SEED_UID, name: 'सुनीता देवी' },
      closesAt: Timestamp.fromDate(closesAt),
      message: hi('इस बार एक मोबाइल नंबर से एक ही शिकायत ली जाएगी।', 'One complaint per mobile number this time.'),
      nextOpening: null, lastClosedAt: at(-7, 17), updatedAt: nowTs,
    };

const village = {
  name: hi('ग्राम पंचायत अचरोल', 'Gram Panchayat Achrol'),
  district: hi('जयपुर', 'Jaipur'), state: hi('राजस्थान', 'Rajasthan'),
  block: null, pin: null,
  wardCount: 11, population: 8450, households: 1620, literacy: 71,
  about: hi('अचरोल जयपुर जिले की एक ग्राम पंचायत है। यहां का इतिहास, संस्कृति, मेले-त्योहार और प्रमुख स्थलों की जानकारी पंचायत द्वारा दिए गए तथ्यों के अनुसार यहां लिखी जाएगी।',
    'Achrol is a gram panchayat in Jaipur district. Its history, culture, fairs and landmarks will be added here from facts confirmed by the panchayat.'),
  facilities: [
    { icon: 'school', name: hi('विद्यालय', 'Schools'), detail: hi('3 सरकारी, 2 निजी', '3 government, 2 private') },
    { icon: 'hospital', name: hi('स्वास्थ्य केंद्र', 'Health centre'), detail: hi('1 प्राथमिक', '1 primary') },
    { icon: 'baby', name: hi('आंगनवाड़ी', 'Anganwadi'), detail: hi('6 केंद्र', '6 centres') },
    { icon: 'landmark', name: hi('बैंक / ATM', 'Bank / ATM'), detail: hi('2 शाखाएं', '2 branches') },
    { icon: 'store', name: hi('ई-मित्र केंद्र', 'e-Mitra centres'), detail: hi('4 केंद्र', '4 centres') },
    { icon: 'bus', name: hi('बस स्टैंड', 'Bus stand'), detail: hi('जयपुर के लिए बसें', 'Buses to Jaipur') },
  ],
  office: {
    address: hi('पंचायत भवन, मुख्य बाज़ार के पास, अचरोल, जिला जयपुर, राजस्थान', 'Panchayat Bhawan, near main market, Achrol, Jaipur, Rajasthan'),
    hours: [
      { label: hi('सोम – शनि', 'Mon – Sat'), value: hi('सुबह 10:00 – शाम 5:00', '10:00 AM – 5:00 PM') },
      { label: hi('भोजनावकाश', 'Lunch'), value: hi('दोपहर 1:30 – 2:00', '1:30 – 2:00 PM') },
      { label: hi('रविवार', 'Sunday'), value: hi('अवकाश', 'Closed') },
      { label: hi('सरपंच से भेंट', 'Meet the Sarpanch'), value: hi('सोम–शुक्र, 11 – 1', 'Mon–Fri, 11 – 1') },
    ],
    openDays: [1, 2, 3, 4, 5, 6], openFrom: '10:00', openTo: '17:00',
    phone: '+919000000000', email: 'office@achrol.example',
    lat: 27.086, lng: 75.878, // dummy pin; confirm the real location
  },
  updatedAt: nowTs,
};

// ---------- notices ----------
type NoticeSeed = Record<string, unknown> & { id: string };
const notice = (n: NoticeSeed) => ({
  wards: [], audioPath: null, attachments: [], pinned: false, status: 'published', notify: true,
  expiresAt: null, event: null, source: null, createdBy: 'seed', createdAt: n.publishedAt, updatedAt: n.publishedAt, ...n,
});
const notices = [
  notice({
    id: 'box-open', category: 'box', publishedAt: at(0, 10), source: hi('प्रधान', 'Pradhan'), status: boxClosed ? 'draft' : 'published',
    title: hi('शिकायत पेटी खुल गई है — शाम तक शिकायत दर्ज करें', 'The complaint box is open — file your complaint today'),
    body: hi('इस बार एक मोबाइल नंबर से एक शिकायत ली जाएगी। शिकायत भेजने के लिए इंटरनेट ज़रूरी है।\n\nमोबाइल नंबर WhatsApp पर आए कोड से सत्यापित होगा। चाहें तो अपना नाम गुप्त रख सकते हैं।',
      'One complaint per mobile number this time. You need internet to send it.\n\nYour number is verified with a code on WhatsApp. You can keep your name secret if you wish.'),
  }),
  notice({
    id: 'water-cut', category: 'urgent', publishedAt: at(0, 9, 30), wards: [3, 4, 5, 6], pinned: true,
    source: hi('जलदाय विभाग', 'Water department (PHED)'), expiresAt: at(1, 15),
    event: { at: at(1, 10), endAt: at(1, 14), place: hi('वार्ड 3 से 6', 'Wards 3 to 6'), chair: null },
    title: hi('वार्ड 3 से 6 में कल पानी की आपूर्ति बंद रहेगी', 'No water supply in wards 3–6 tomorrow'),
    body: hi('पाइपलाइन मरम्मत के कारण कल सुबह 10 से दोपहर 2 बजे तक वार्ड 3, 4, 5 और 6 में पानी की आपूर्ति बंद रहेगी।\n\nकृपया आज ही पानी भरकर रखें। असुविधा के लिए खेद है।',
      'Because of pipeline repairs, there will be no water in wards 3, 4, 5 and 6 tomorrow from 10 AM to 2 PM.\n\nPlease store water today. Sorry for the inconvenience.'),
  }),
  notice({
    id: 'gram-sabha', category: 'gramsabha', publishedAt: at(-1, 11), source: hi('सरपंच कार्यालय', 'Sarpanch office'),
    event: { at: at(3, 11), endAt: null, place: hi('पंचायत भवन परिसर, अचरोल', 'Panchayat Bhawan, Achrol'), chair: hi('सरपंच', 'Sarpanch') },
    title: hi('विशेष ग्राम सभा की बैठक पंचायत भवन में', 'Special Gram Sabha meeting at the Panchayat Bhawan'),
    body: hi('समस्त ग्रामवासियों को सूचित किया जाता है कि ग्राम पंचायत अचरोल की **विशेष ग्राम सभा** सुबह **11:00 बजे** पंचायत भवन परिसर में आयोजित की जाएगी।\n\n**बैठक का एजेंडा:**\n- प्रधानमंत्री आवास योजना (ग्रामीण) की पात्र सूची का सत्यापन\n- वर्ष 2027-28 की ग्राम पंचायत विकास योजना (GPDP) पर चर्चा\n- मनरेगा के नए कार्यों का प्रस्ताव\n- पेयजल व स्वच्छता से जुड़ी समस्याएं\n\nसभी ग्रामवासियों, विशेषकर महिलाओं और युवाओं से अनुरोध है कि अधिक से अधिक संख्या में भाग लेकर गांव के विकास में अपनी भागीदारी निभाएं।'),
  }),
  notice({
    id: 'health-camp', category: 'camp', publishedAt: at(-2, 12), source: hi('स्वास्थ्य विभाग', 'Health department'),
    event: { at: at(6, 9), endAt: at(6, 15), place: hi('राजकीय विद्यालय परिसर', 'Government school campus'), chair: null },
    title: hi('निःशुल्क स्वास्थ्य जांच शिविर', 'Free health check-up camp'),
    body: hi('राजकीय विद्यालय परिसर में निःशुल्क स्वास्थ्य जांच शिविर लगाया जाएगा।\n\n- बीपी और शुगर की जांच\n- आंखों की जांच\n- ज़रूरी दवाइयां मुफ्त\n\nअपना आधार या जन आधार कार्ड साथ लाएं।'),
  }),
  notice({
    id: 'pension-verify', category: 'scheme', publishedAt: at(-4, 10), source: hi('पंचायत कार्यालय', 'Panchayat office'),
    title: hi('वृद्धावस्था पेंशन का वार्षिक भौतिक सत्यापन 31 दिसंबर तक करवाएं', 'Complete the yearly pension verification by 31 December'),
    body: hi('सभी पेंशनधारी 31 दिसंबर तक ई-मित्र केंद्र या पंचायत कार्यालय में अपना वार्षिक भौतिक सत्यापन करवाएं, नहीं तो पेंशन रुक सकती है।\n\n- जन आधार कार्ड\n- आधार कार्ड\n- बैंक पासबुक'),
  }),
  notice({
    id: 'job-card', category: 'scheme', publishedAt: at(-7, 10), source: hi('रोज़गार सहायक', 'MGNREGA assistant'),
    title: hi('मनरेगा: नए जॉब कार्ड के लिए आवेदन पंचायत कार्यालय में जमा करें', 'MGNREGA: submit new job card applications at the panchayat office'),
    body: hi('जिन परिवारों के पास मनरेगा जॉब कार्ड नहीं है, वे जन आधार, फोटो और बैंक खाते की जानकारी के साथ पंचायत कार्यालय में आवेदन करें।'),
  }),
  notice({
    id: 'transformer', category: 'electricity', publishedAt: at(-10, 16), wards: [8], source: hi('बिजली विभाग', 'Electricity department'),
    title: hi('वार्ड 8 में नया ट्रांसफार्मर लगाया गया, बिजली आपूर्ति सामान्य', 'New transformer installed in ward 8; supply is normal'),
    body: hi('वार्ड 8 में नया ट्रांसफार्मर लगा दिया गया है। अब बिजली आपूर्ति सामान्य है। कोई समस्या हो तो बिजली शिकायत नंबर 1912 पर कॉल करें।'),
  }),
  notice({
    id: 'cleanliness', category: 'general', publishedAt: at(-13, 9), source: hi('प्रधान', 'Pradhan'),
    title: hi('स्वच्छता अभियान: हर शनिवार सुबह 8 बजे सामूहिक सफाई', 'Cleanliness drive every Saturday at 8 AM'),
    body: hi('हर शनिवार सुबह 8 बजे गांव में सामूहिक सफाई अभियान चलेगा। सभी ग्रामवासियों से भाग लेने का अनुरोध है।'),
  }),
];

// ---------- schemes ----------
const scheme = (s: Record<string, unknown> & { id: string }) => ({
  highlights: [], notEligible: null, officialUrl: null, featured: false, active: true, ...stamp, ...s,
});
const schemes = [
  scheme({
    id: 'pmay-g', order: 1, featured: true, icon: 'house', tone: 'gold', level: 'central', category: 'housing',
    name: hi('प्रधानमंत्री आवास योजना (ग्रामीण)', 'Pradhan Mantri Awas Yojana (Gramin)'),
    summary: hi('पक्का घर बनाने के लिए ₹1.20 लाख तक की सहायता', 'Up to ₹1.20 lakh to build a pucca house'),
    description: hi('बेघर या कच्चे मकान में रहने वाले ग्रामीण परिवारों को पक्का घर बनाने के लिए आर्थिक सहायता।'),
    highlights: [
      { label: hi('सहायता राशि'), value: hi('₹1.20 लाख'), note: hi('मैदानी क्षेत्र') },
      { label: hi('मनरेगा मज़दूरी'), value: hi('90 दिन'), note: hi('घर बनाने के लिए') },
      { label: hi('शौचालय'), value: hi('₹12,000'), note: hi('स्वच्छ भारत मिशन से') },
      { label: hi('भुगतान'), value: hi('सीधे खाते में'), note: hi('किस्तों में (DBT)') },
    ],
    eligibility: [
      hi('बेघर परिवार, या जो कच्चे/टूटे मकान (0, 1 या 2 कमरे) में रहते हैं'),
      hi('जिनका नाम आवास+ सर्वे / SECC सूची में है और ग्राम सभा ने सत्यापित किया है'),
      hi('प्राथमिकता: SC/ST, अल्पसंख्यक, विधवा, विशेष योग्यजन, भूमिहीन मज़दूर'),
    ],
    notEligible: hi('पक्का मकान, चार पहिया वाहन, या सरकारी नौकरी वाले परिवार आमतौर पर पात्र नहीं होते।'),
    documents: [hi('आधार कार्ड'), hi('जन आधार कार्ड'), hi('मनरेगा जॉब कार्ड'), hi('बैंक खाता पासबुक'), hi('मोबाइल नंबर'), hi('स्वच्छ भारत मिशन संख्या')],
    howToApply: [
      { title: hi('सूची में नाम जांचें'), detail: hi('पंचायत कार्यालय में या आधिकारिक पोर्टल पर अपना नाम देखें') },
      { title: hi('ग्राम सभा में सत्यापन'), detail: hi('ग्राम सभा में पात्र सूची पढ़ी और स्वीकृत की जाती है') },
      { title: hi('दस्तावेज़ जमा करें'), detail: hi('ग्राम विकास अधिकारी के पास ऊपर दिए दस्तावेज़ जमा करें') },
      { title: hi('स्वीकृति और किस्तें'), detail: hi('निर्माण की प्रगति के अनुसार राशि सीधे बैंक खाते में आती है') },
    ],
    officialUrl: 'https://pmayg.nic.in',
  }),
  scheme({
    id: 'mgnrega', order: 2, featured: true, icon: 'shovel', tone: 'green', level: 'central', category: 'employment',
    name: hi('महात्मा गांधी नरेगा', 'MGNREGA'),
    summary: hi('हर ग्रामीण परिवार को साल में 100 दिन तक का रोज़गार', 'Up to 100 days of guaranteed work a year for every rural household'),
    description: hi('ग्रामीण परिवार के वयस्क सदस्य जो अकुशल शारीरिक काम करना चाहते हैं, उन्हें गांव में ही रोज़गार।'),
    highlights: [
      { label: hi('रोज़गार'), value: hi('100 दिन'), note: hi('प्रति परिवार, प्रति वर्ष') },
      { label: hi('काम'), value: hi('5 किमी के भीतर'), note: hi('अन्यथा अतिरिक्त भत्ता') },
      { label: hi('भुगतान'), value: hi('सीधे खाते में'), note: hi('15 दिन के भीतर') },
    ],
    eligibility: [hi('ग्रामीण क्षेत्र में रहने वाला परिवार'), hi('परिवार का 18 वर्ष से अधिक आयु का सदस्य'), hi('अकुशल शारीरिक काम करने को तैयार')],
    documents: [hi('जन आधार कार्ड'), hi('आधार कार्ड'), hi('पासपोर्ट साइज़ फोटो'), hi('बैंक खाता पासबुक')],
    howToApply: [
      { title: hi('जॉब कार्ड के लिए आवेदन'), detail: hi('पंचायत कार्यालय में लिखित आवेदन दें') },
      { title: hi('जॉब कार्ड प्राप्त करें'), detail: hi('15 दिन के भीतर जॉब कार्ड जारी होता है') },
      { title: hi('काम की मांग करें'), detail: hi('रोज़गार सहायक को लिखित में काम की मांग दें') },
    ],
    officialUrl: 'https://nrega.nic.in',
  }),
  scheme({
    id: 'pm-kisan', order: 3, icon: 'wheat', tone: 'green', level: 'central', category: 'farmer',
    name: hi('पीएम किसान सम्मान निधि', 'PM-KISAN'),
    summary: hi('किसान परिवारों को ₹6,000 प्रति वर्ष, तीन किस्तों में', '₹6,000 a year to farmer families in three instalments'),
    description: hi('खेती योग्य भूमि वाले किसान परिवारों को सीधे बैंक खाते में आर्थिक सहायता।'),
    highlights: [{ label: hi('राशि'), value: hi('₹6,000'), note: hi('प्रति वर्ष') }, { label: hi('किस्तें'), value: hi('3'), note: hi('₹2,000 हर चार महीने') }],
    eligibility: [hi('जिनके नाम पर खेती योग्य भूमि है'), hi('ई-केवाईसी पूरी हो')],
    notEligible: hi('आयकर दाता, संवैधानिक पद पर रहे व्यक्ति और कुछ पेंशनधारी पात्र नहीं हैं।'),
    documents: [hi('आधार कार्ड'), hi('भूमि के कागज़ (जमाबंदी)'), hi('बैंक खाता पासबुक')],
    howToApply: [
      { title: hi('ऑनलाइन या ई-मित्र पर पंजीकरण'), detail: hi('आधिकारिक पोर्टल या नज़दीकी ई-मित्र केंद्र पर') },
      { title: hi('ई-केवाईसी करवाएं'), detail: hi('आधार से ओटीपी या बायोमेट्रिक द्वारा') },
    ],
    officialUrl: 'https://pmkisan.gov.in',
  }),
  scheme({
    id: 'ssp', order: 4, featured: true, icon: 'hand-heart', tone: 'blue', level: 'state', category: 'pension',
    name: hi('सामाजिक सुरक्षा पेंशन', 'Social security pension'),
    summary: hi('वृद्धावस्था, विधवा/एकल नारी एवं विशेष योग्यजन मासिक पेंशन', 'Monthly pension for the elderly, widows/single women and persons with disabilities'),
    description: hi('राजस्थान सरकार की मासिक पेंशन योजनाएं।'),
    eligibility: [hi('वृद्धावस्था: पुरुष 58 वर्ष, महिला 55 वर्ष या अधिक'), hi('विधवा / परित्यक्ता / तलाकशुदा महिलाएं'), hi('40% या अधिक दिव्यांगता वाले व्यक्ति'), hi('परिवार की आय निर्धारित सीमा से कम')],
    documents: [hi('जन आधार कार्ड'), hi('आधार कार्ड'), hi('आयु प्रमाण'), hi('बैंक खाता पासबुक')],
    howToApply: [
      { title: hi('ई-मित्र पर आवेदन'), detail: hi('जन आधार के साथ नज़दीकी ई-मित्र केंद्र पर') },
      { title: hi('सत्यापन'), detail: hi('पंचायत / विकास अधिकारी द्वारा सत्यापन') },
      { title: hi('हर वर्ष भौतिक सत्यापन'), detail: hi('पेंशन जारी रखने के लिए ज़रूरी') },
    ],
    officialUrl: 'https://ssp.rajasthan.gov.in',
  }),
  scheme({
    id: 'ayushman', order: 5, icon: 'heart-pulse', tone: 'red', level: 'both', category: 'health',
    name: hi('आयुष्मान भारत स्वास्थ्य बीमा', 'Ayushman Bharat health insurance'),
    summary: hi('पात्र परिवारों को ₹5 लाख तक का मुफ्त इलाज', 'Free treatment up to ₹5 lakh for eligible families'),
    description: hi('सूचीबद्ध सरकारी और निजी अस्पतालों में पात्र परिवारों का मुफ्त इलाज।'),
    eligibility: [hi('SECC सूची या राज्य योजना में पात्र परिवार'), hi('जन आधार से जुड़ा परिवार')],
    documents: [hi('जन आधार कार्ड'), hi('आधार कार्ड')],
    howToApply: [{ title: hi('कार्ड बनवाएं'), detail: hi('ई-मित्र केंद्र या आधिकारिक पोर्टल पर आयुष्मान कार्ड बनवाएं') }],
    officialUrl: 'https://beneficiary.nha.gov.in',
  }),
  scheme({
    id: 'ujjwala', order: 6, icon: 'flame', tone: 'gold', level: 'central', category: 'energy',
    name: hi('प्रधानमंत्री उज्ज्वला योजना', 'PM Ujjwala Yojana'),
    summary: hi('गरीब परिवारों की महिलाओं को मुफ्त गैस कनेक्शन', 'Free LPG connection for women from poor households'),
    description: hi('पात्र परिवार की वयस्क महिला के नाम पर मुफ्त एलपीजी कनेक्शन।'),
    eligibility: [hi('18 वर्ष से अधिक आयु की महिला'), hi('परिवार में पहले से गैस कनेक्शन न हो')],
    documents: [hi('आधार कार्ड'), hi('राशन कार्ड'), hi('बैंक खाता पासबुक')],
    howToApply: [{ title: hi('गैस एजेंसी पर आवेदन'), detail: hi('नज़दीकी गैस वितरक या आधिकारिक पोर्टल पर') }],
    officialUrl: 'https://pmuy.gov.in',
  }),
  scheme({
    id: 'nfsa', order: 7, icon: 'package', tone: 'green', level: 'both', category: 'food',
    name: hi('राष्ट्रीय खाद्य सुरक्षा (राशन)', 'National Food Security (ration)'),
    summary: hi('पात्र परिवारों के हर सदस्य को हर माह 5 किलो मुफ्त अनाज', '5 kg free grain a month for each member of eligible families'),
    description: hi('खाद्य सुरक्षा सूची में शामिल परिवारों को राशन की दुकान से मुफ्त अनाज।'),
    eligibility: [hi('खाद्य सुरक्षा सूची में नाम'), hi('जन आधार से जुड़ा राशन कार्ड')],
    documents: [hi('जन आधार कार्ड'), hi('राशन कार्ड')],
    howToApply: [{ title: hi('आवेदन'), detail: hi('ई-मित्र केंद्र पर खाद्य सुरक्षा के लिए आवेदन करें') }],
    officialUrl: 'https://food.rajasthan.gov.in',
  }),
  scheme({
    id: 'sbm-g', order: 8, icon: 'bath', tone: 'blue', level: 'central', category: 'sanitation',
    name: hi('स्वच्छ भारत मिशन (ग्रामीण)', 'Swachh Bharat Mission (Gramin)'),
    summary: hi('घर में शौचालय बनाने के लिए ₹12,000 प्रोत्साहन राशि', '₹12,000 incentive to build a household toilet'),
    description: hi('जिन परिवारों के घर में शौचालय नहीं है, उन्हें शौचालय बनाने के लिए प्रोत्साहन राशि।'),
    eligibility: [hi('घर में शौचालय न हो'), hi('पात्र श्रेणी के ग्रामीण परिवार')],
    documents: [hi('आधार कार्ड'), hi('जन आधार कार्ड'), hi('बैंक खाता पासबुक')],
    howToApply: [{ title: hi('पंचायत में आवेदन'), detail: hi('ग्राम विकास अधिकारी के पास आवेदन जमा करें') }],
    officialUrl: 'https://swachhbharatmission.ddws.gov.in',
  }),
  scheme({
    id: 'scholarship', order: 9, icon: 'graduation-cap', tone: 'gold', level: 'state', category: 'education',
    name: hi('छात्रवृत्ति योजनाएं', 'Scholarships'),
    summary: hi('स्कूल व कॉलेज के पात्र विद्यार्थियों को छात्रवृत्ति', 'Scholarships for eligible school and college students'),
    description: hi('विभिन्न वर्गों के विद्यार्थियों के लिए राज्य व केंद्र की छात्रवृत्तियां।'),
    eligibility: [hi('मान्यता प्राप्त संस्थान में पढ़ाई'), hi('परिवार की आय निर्धारित सीमा से कम')],
    documents: [hi('जन आधार कार्ड'), hi('पिछली कक्षा की अंकतालिका'), hi('आय प्रमाण पत्र'), hi('बैंक खाता पासबुक')],
    howToApply: [{ title: hi('SSO से आवेदन'), detail: hi('राजस्थान SSO पोर्टल पर छात्रवृत्ति के लिए आवेदन करें') }],
    officialUrl: 'https://sso.rajasthan.gov.in',
  }),
];

// ---------- contacts ----------
let order = 0;
const contact = (scope: 'helpline' | 'local', icon: string, name: [string, string], phone: string, note: [string, string] | null, extra: Record<string, unknown> = {}) => ({
  id: `c${++order}`, scope, icon, name: hi(...name), phone, note: note ? hi(...note) : null, sos: false, order, ...stamp, ...extra,
});
const contacts = [
  contact('helpline', 'siren', ['आपातकाल', 'Emergency'], '112', ['पुलिस, एम्बुलेंस, फायर — किसी भी आपात स्थिति में', 'Police, ambulance, fire — any emergency'], { sos: true }),
  contact('helpline', 'ambulance', ['एम्बुलेंस', 'Ambulance'], '108', ['मुफ्त, 24 घंटे', 'Free, 24 hours'], { urgent: true }),
  contact('helpline', 'flame', ['फायर ब्रिगेड', 'Fire brigade'], '101', ['आग लगने पर', 'In case of fire'], { urgent: true }),
  contact('helpline', 'baby', ['चाइल्डलाइन', 'Childline'], '1098', ['बच्चों की सुरक्षा', 'Child safety'], { urgent: true }),
  contact('helpline', 'landmark', ['राजस्थान संपर्क', 'Rajasthan Sampark'], '181', ['सरकारी शिकायत हेल्पलाइन', 'Government grievance helpline']),
  contact('helpline', 'zap', ['बिजली शिकायत', 'Electricity complaints'], '1912', ['बिजली कटौती, खराबी', 'Outages and faults']),
  contact('helpline', 'wheat', ['किसान कॉल सेंटर', 'Kisan call centre'], '18001801551', ['खेती की सलाह, निःशुल्क', 'Farming advice, free'], { display: '1800-180-1551' }),
  contact('local', 'shield', ['पुलिस थाना', 'Police station'], '+919000000101', null),
  contact('local', 'hospital', ['प्राथमिक स्वास्थ्य केंद्र', 'Primary health centre'], '+919000000102', ['सुबह 9 – दोपहर 3', '9 AM – 3 PM']),
  contact('local', 'zap', ['बिजली लाइनमैन', 'Electricity lineman'], '+919000000103', null),
  contact('local', 'droplets', ['जलदाय विभाग (PHED)', 'Water department (PHED)'], '+919000000104', null),
  contact('local', 'baby', ['आशा सहयोगिनी / ANM', 'ASHA / ANM'], '+919000000105', null),
  contact('local', 'paw-print', ['पशु चिकित्सालय', 'Veterinary hospital'], '+919000000106', null),
  contact('local', 'package', ['राशन डीलर', 'Ration dealer'], '+919000000107', null),
  contact('local', 'school', ['राजकीय विद्यालय', 'Government school'], '+919000000108', null),
];

// ---------- team ----------
order = 0;
const person = (group: 'head' | 'office' | 'ward', name: string, designation: [string, string], phone: string, address: string | null, extra: Record<string, unknown> = {}) => ({
  id: `t${++order}`, group, name: hi(name), designation: hi(...designation), ward: null, phone, showPhone: true,
  address, showAddress: true, photoPath: null as string | null, message: null, hours: null, memberUid: null as string | null, order, ...stamp, ...extra,
});
const wardNames = ['सुरेश चंद', 'सीता देवी', 'भंवरलाल', 'राधा कुमारी', 'रामेश्वर प्रसाद', 'मंजू देवी', 'हरिराम', 'पूजा कुमारी', 'कैलाश चंद', 'संतोष देवी', 'महेश कुमार'];
const wardStreets = ['मंदिर वाली गली', 'स्कूल वाली गली', 'मुख्य बाज़ार', 'तालाब के पास', 'बस स्टैंड के पास', 'पुराना कुआं',
  'नई आबादी', 'गौशाला रोड', 'पानी की टंकी के पास', 'खेल मैदान के पास', 'ढाणी रोड'];
const office = 'ग्राम पंचायत भवन, अचरोल (कार्यालय)';
const team = [
  person('head', 'श्रीमती सुनीता देवी', ['सरपंच', 'Sarpanch'], '+919123123101', 'मकान नं. 12, मुख्य बाज़ार, वार्ड 3, अचरोल', {
    message: hi('हमारा लक्ष्य है कि अचरोल का हर परिवार हर योजना का लाभ उठाए और कोई भी शिकायत बिना जवाब के न रहे।',
      'Our goal is that every family in Achrol benefits from every scheme and no complaint goes unanswered.'),
    hours: hi('सोम–शुक्र, सुबह 11 से 1', 'Mon–Fri, 11 AM to 1 PM'),
  }),
  person('office', 'मोहनलाल', ['उप-सरपंच', 'Up-Sarpanch'], '+919123123102', 'वार्ड 7, स्कूल वाली गली, अचरोल'),
  person('office', 'रमेश कुमार', ['ग्राम विकास अधिकारी', 'Village Development Officer'], '+919123123103', office, {
    hours: hi('सोम–शनि, सुबह 10 से शाम 5', 'Mon–Sat, 10 AM to 5 PM'),
  }),
  person('office', 'विकास यादव', ['रोज़गार सहायक (मनरेगा)', 'MGNREGA assistant'], '+919123123104', office),
  person('office', 'अनिल शर्मा', ['पटवारी', 'Patwari'], '+919123123105', 'पटवार भवन, अचरोल'),
  // Has turned "show my address" off: the popup shows the number but not the address.
  person('office', 'कमला देवी', ['आशा सहयोगिनी', 'ASHA worker'], '+919123123106', 'वार्ड 2, अचरोल', { showAddress: false }),
  person('office', 'गीता शर्मा', ['आंगनवाड़ी कार्यकर्ता', 'Anganwadi worker'], '+919123123107', 'आंगनवाड़ी केंद्र, वार्ड 4, अचरोल'),
  ...wardNames.map((n, i) => person('ward', n, ['वार्ड पंच', 'Ward member'], `+9191231231${i + 11}`,
    `वार्ड ${i + 1}, ${wardStreets[i]}, अचरोल`,
    // Ward 11 shares neither number nor address: the popup says contact details aren't public.
    i === 10 ? { ward: i + 1, showPhone: false, showAddress: false } : { ward: i + 1 })),
];

// Placeholder "photos" (a plain silhouette, clearly not a real person) for a few people,
// so both looks can be checked: photo, and the first letter of the name.
const portrait = (from: string, to: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="256" height="256" fill="url(#g)"/>
<circle cx="128" cy="102" r="46" fill="#fff" fill-opacity=".88"/>
<path d="M36 256c6-58 46-90 92-90s86 32 92 90z" fill="#fff" fill-opacity=".88"/>
</svg>`;
const photos: Record<string, string> = {
  t1: portrait('#e9a23b', '#b56c0d'),
  t2: portrait('#177a50', '#0b3d2c'),
  t3: portrait('#3d7cc4', '#1f4f87'),
  t12: portrait('#c2562f', '#8a3218'),
};

/** Uploads the placeholder photos to the Storage emulator; skips them (initials only) if it isn't running. */
async function uploadPhotos(): Promise<number> {
  try {
    const bucket = getStorage().bucket();
    await bucket.deleteFiles({ prefix: 'public/team/' });
    await bucket.deleteFiles({ prefix: 'public/works/' });
    for (const p of money.photoFiles) {
      await bucket.file(p.path).save(Buffer.from(workPhotoSvg(p.label, p.tone)), { contentType: 'image/svg+xml', resumable: false });
    }
    // An "after" photo on one resolved complaint (0040), for the villager status page.
    await bucket.deleteFiles({ prefix: 'complaints/' });
    const jpg = await sharp(Buffer.from(workPhotoSvg('नाली साफ़ हुई', 2))).jpeg({ quality: 80 }).toBuffer();
    await bucket.file(resPhotoPath()).save(jpg, { contentType: 'image/jpeg', resumable: false });
    for (const [id, svg] of Object.entries(photos)) {
      // A new name each run: clearing the old cards fires the photo-cleanup trigger, which must not hit the new file.
      const path = `public/team/${id}/seed-${now.getTime()}.svg`;
      await bucket.file(path).save(Buffer.from(svg), { contentType: 'image/svg+xml', resumable: false });
      const p = team.find((t) => t.id === id);
      if (p) p.photoPath = path;
    }
    return Object.keys(photos).length + money.photoFiles.length + 1;
  } catch (e) {
    console.warn(`Storage emulator not reachable, team photos skipped: ${(e as Error).message}`);
    return 0;
  }
}

// ---------- works & budget ----------
// Indian financial year (April–March), same rule as the app's currentFY().
const fyStart = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
const FY = `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}`;
const thisYearNo = now.getFullYear();
const money = worksSeed(FY, at, thisYearNo);

// ---------- gallery ----------
order = 0;
const photo = (caption: [string, string], album: [string, string], tone: number, extra: Record<string, unknown> = {}) => ({
  id: `g${++order}`, path: null, caption: hi(...caption), album: hi(...album), tone, kind: 'photo', count: null,
  workId: null, takenAt: at(-order * 6), order, ...stamp, ...extra,
});
const gallery = [
  photo(['स्वच्छता अभियान', 'Cleanliness drive'], ['स्वच्छता अभियान', 'Cleanliness drive'], 1, { count: 24, featured: true }),
  photo(['ग्राम सभा', 'Gram Sabha'], ['ग्राम सभा', 'Gram Sabha'], 2),
  photo(['स्वास्थ्य शिविर', 'Health camp'], ['शिविर', 'Camps'], 3),
  photo(['सड़क निर्माण', 'Road construction'], ['विकास कार्य', 'Development works'], 4, { kind: 'video' }),
  photo(['वृक्षारोपण', 'Tree planting'], ['स्वच्छता अभियान', 'Cleanliness drive'], 6),
  photo(['दीपावली उत्सव', 'Diwali celebration'], ['त्योहार', 'Festivals'], 5, { count: 18, wide: true }),
  photo(['हैंडपंप लोकार्पण', 'Hand pump inauguration'], ['विकास कार्य', 'Development works'], 2, { workId: 'w6' }),
  photo(['आंगनवाड़ी', 'Anganwadi'], ['शिविर', 'Camps'], 1),
  photo(['तालाब गहरीकरण', 'Pond deepening'], ['विकास कार्य', 'Development works'], 3, { workId: 'w2' }),
  photo(['खेल प्रतियोगिता', 'Sports competition'], ['त्योहार', 'Festivals'], 4),
];

// ---------- office services & portals ----------
order = 0;
const service = (icon: string, name: [string, string], documents: string, duration: string, fee: string | null) => ({
  id: `s${++order}`, icon, name: hi(...name), documents: hi(documents), duration: hi(duration), fee: fee ? hi(fee) : null, order, ...stamp,
});
const services = [
  service('baby', ['जन्म पंजीकरण व प्रमाण पत्र', 'Birth registration & certificate'], 'अस्पताल पर्ची, माता-पिता का आधार', '7 दिन', 'निःशुल्क*'),
  service('file-minus', ['मृत्यु पंजीकरण व प्रमाण पत्र', 'Death registration & certificate'], 'आधार, सूचना फॉर्म', '7 दिन', 'निःशुल्क*'),
  service('heart-handshake', ['विवाह पंजीकरण', 'Marriage registration'], 'आधार, आयु प्रमाण, फोटो, 2 गवाह', '15 दिन', null),
  service('shovel', ['मनरेगा जॉब कार्ड', 'MGNREGA job card'], 'जन आधार, फोटो, बैंक खाता', '15 दिन', 'निःशुल्क'),
  service('hand-heart', ['पेंशन आवेदन में सहायता', 'Help with pension applications'], 'जन आधार, आयु प्रमाण, बैंक खाता', '30 दिन', null),
];
order = 0;
const link = (icon: string, name: [string, string], url: string) => ({ id: `l${++order}`, icon, name: hi(...name), url, order, ...stamp });
const links = [
  link('id-card', ['जन आधार', 'Jan Aadhaar'], 'https://janaadhaar.rajasthan.gov.in'),
  link('store', ['ई-मित्र', 'e-Mitra'], 'https://emitra.rajasthan.gov.in'),
  link('key-round', ['राजस्थान SSO', 'Rajasthan SSO'], 'https://sso.rajasthan.gov.in'),
  link('shovel', ['मनरेगा (NREGA)', 'MGNREGA (NREGA)'], 'https://nrega.nic.in'),
  link('wheat', ['पीएम किसान', 'PM-KISAN'], 'https://pmkisan.gov.in'),
  link('landmark', ['ई-ग्राम स्वराज', 'eGramSwaraj'], 'https://egramswaraj.gov.in'),
  link('map', ['भू-अभिलेख (अपना खाता)', 'Land records (Apna Khata)'], 'https://apnakhata.rajasthan.gov.in'),
  link('folder-lock', ['डिजिलॉकर', 'DigiLocker'], 'https://www.digilocker.gov.in'),
];

// ---------- polls ----------
const polls = [
  {
    id: 'p-priority', status: 'open', wards: [], closesAt: at(8, 23, 59), createdAt: at(-5), outcome: null, outcomeStatus: null,
    question: hi('अगले साल सबसे पहले कौन-सा काम होना चाहिए?', 'Which work should come first next year?'),
    options: [
      { id: 'road', label: hi('पक्की सड़क (वार्ड 8–11)', 'Paved road (wards 8–11)') },
      { id: 'tank', label: hi('नई पेयजल टंकी', 'New water tank') },
      { id: 'ground', label: hi('खेल मैदान', 'Playground') },
      { id: 'library', label: hi('सार्वजनिक पुस्तकालय', 'Public library') },
    ],
    results: { counts: { road: 257, tank: 190, ground: 92, library: 73 }, total: 612 },
  },
  {
    id: 'p-time', status: 'open', wards: [], closesAt: at(13, 23, 59), createdAt: at(-2), outcome: null, outcomeStatus: null,
    question: hi('ग्राम सभा के लिए कौन-सा समय सबसे सुविधाजनक है?', 'Which time suits you best for the Gram Sabha?'),
    options: [
      { id: 'm9', label: hi('सुबह 9 से 11 बजे', '9 to 11 AM') },
      { id: 'm11', label: hi('सुबह 11 से 1 बजे', '11 AM to 1 PM') },
      { id: 'e4', label: hi('शाम 4 से 6 बजे', '4 to 6 PM') },
    ],
    results: { counts: {}, total: 0 },
  },
  {
    id: 'p-clean', status: 'closed', wards: [], closesAt: at(-30), createdAt: at(-45),
    outcome: hi('हर शनिवार सुबह 8 बजे सफाई अभियान शुरू हो गया है', 'A cleanliness drive now runs every Saturday at 8 AM'), outcomeStatus: 'done',
    question: hi('स्वच्छता अभियान किस दिन हो?', 'Which day for the cleanliness drive?'),
    options: [{ id: 'sat', label: hi('शनिवार', 'Saturday') }, { id: 'sun', label: hi('रविवार', 'Sunday') }],
    results: { counts: { sat: 278, sun: 202 }, total: 480 },
  },
  {
    id: 'p-lights', status: 'closed', wards: [], closesAt: at(-60), createdAt: at(-75),
    outcome: hi('मुख्य बाज़ार में 12 नई लाइटें स्वीकृत, काम जनवरी में', '12 new lights sanctioned for the main market, work in January'), outcomeStatus: 'progress',
    question: hi('नई स्ट्रीट लाइट पहले कहां लगें?', 'Where should new street lights go first?'),
    options: [{ id: 'market', label: hi('मुख्य बाज़ार', 'Main market') }, { id: 'school', label: hi('स्कूल मार्ग', 'School road') }, { id: 'temple', label: hi('मंदिर चौक', 'Temple square') }],
    results: { counts: { market: 249, school: 170, temple: 111 }, total: 530 },
  },
];

// ---------- members (people who log in) ----------
// Each member's id is their Auth uid; their Team card links back with memberUid.
type Perm = 'notices.post' | 'box.control' | 'complaints.assign' | 'content.edit' | 'polls.manage' | 'reports.view' | 'families.manage' | 'works.manage' | 'budget.manage';
interface SeedMember { uid: string; teamId: string; role: 'pradhan' | 'staff' | 'ward'; perms: Perm[] }
const seedMembers: SeedMember[] = [
  { uid: 'u-pradhan', teamId: 't1', role: 'pradhan', perms: [] },
  { uid: 'u-ramesh', teamId: 't3', role: 'staff', perms: ['notices.post', 'box.control', 'content.edit', 'reports.view', 'families.manage', 'works.manage', 'budget.manage'] },
  { uid: 'u-vikas', teamId: 't4', role: 'staff', perms: ['content.edit', 'families.manage', 'works.manage'] },
  ...wardNames.map((_, i) => ({ uid: `u-ward-${i + 1}`, teamId: `t${8 + i}`, role: 'ward' as const, perms: [] as Perm[] })),
];
const members = seedMembers.map((s) => {
  const card = team.find((t) => t.id === s.teamId)!;
  card.memberUid = s.uid;
  return {
    id: s.uid,
    name: card.name.hi.replace(/^श्रीमती /, ''),
    phone: card.phone,
    role: s.role,
    ward: card.ward,
    designation: card.designation,
    perms: Object.fromEntries(s.perms.map((p) => [p, true])),
    active: true,
    lastLoginAt: null,
    createdAt: at(-60), createdBy: SEED_UID, updatedAt: at(-30), updatedBy: SEED_UID,
  };
});
const memberName = (uid: string) => members.find((m) => m.id === uid)!.name;
const actorOf = (uid: string) => {
  const m = members.find((x) => x.id === uid)!;
  return { uid, name: m.name, role: m.role };
};

// ---------- box sessions & complaints ----------
const thisYear = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now).slice(0, 4));
const prevSession = `S-${new Date(now.getTime() - 8 * 86400_000).toISOString().slice(0, 10)}-seed`;
const curSession = boxClosed ? null : (box.sessionId as string);

type Cat = 'water' | 'electricity' | 'road' | 'drain' | 'sanitation' | 'streetlight' | 'other';
interface SeedComplaint {
  seq: number; session: string; cat: Cat; ward: number; text: string; landmark?: string;
  who?: [string, string] | null;            // [name, phone]; null = anonymous
  verified?: boolean;
  status: 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
  priority?: 'normal' | 'urgent';
  to?: string;                              // assignee uid
  created: Timestamp;
  notes?: [string, 'note' | 'status' | 'assign' | 'reject', string, Timestamp][];   // [by uid, type, text, at]
  resolve?: string;
  reject?: string;
  days?: number;                            // days to resolve / reject (default 30 h)
  resPhoto?: boolean;                       // has an "after" photo (resPhotoPath)
}
const resPhotoPath = () => `complaints/ACH-${thisYear}-0040/resolution/1.jpg`;
const P = 'u-pradhan';
const c: SeedComplaint[] = [
  { seq: 31, session: prevSession, cat: 'water', ward: 5, text: 'बस स्टैंड के पास वाले हैंडपंप से गंदा पानी आ रहा है।', who: ['रामलाल जाट', '+919000000201'], status: 'resolved', to: 'u-ward-5', created: at(-8, 10, 40), resolve: 'हैंडपंप की सफ़ाई करवाई, अब साफ़ पानी आ रहा है।' },
  { seq: 32, session: prevSession, cat: 'streetlight', ward: 9, text: 'पानी की टंकी के पास 3 लाइटें एक हफ़्ते से बंद हैं।', who: ['सुरेश सैनी', '+919000000202'], status: 'resolved', to: 'u-ward-9', created: at(-8, 11, 5), resolve: 'तीनों लाइटें बदल दी गईं।' },
  { seq: 33, session: prevSession, cat: 'drain', ward: 2, text: 'स्कूल वाली गली में नाली टूटी है, पानी घरों के सामने भरता है।', landmark: 'राजकीय विद्यालय के पीछे', who: ['कमलेश देवी', '+919000000203'], status: 'resolved', to: 'u-ward-2', created: at(-8, 12, 20), resolve: 'नाली की मरम्मत पूरी।' },
  { seq: 34, session: prevSession, cat: 'road', ward: 4, text: 'मंदिर से स्कूल तक सड़क पर बड़े गड्ढे हैं, बच्चे गिर जाते हैं।', who: ['मोहन सिंह', '+919000000204'], status: 'in_progress', to: 'u-ward-4', created: at(-8, 13, 0),
    notes: [['u-ward-4', 'status', 'सीसी सड़क का काम स्वीकृत है, उसी में ठीक होगा।', at(-6, 11)]] },
  { seq: 35, session: prevSession, cat: 'sanitation', ward: 6, text: 'तालाब के पास कचरा जमा है, बदबू आती है।', who: ['गीता शर्मा', '+919000000205'], status: 'resolved', to: 'u-ward-6', created: at(-8, 15, 30), resolve: 'कचरा उठवा दिया, सफ़ाई कर्मचारी हर सोमवार आएगा।' },
  { seq: 36, session: prevSession, cat: 'water', ward: 1, text: 'पाइपलाइन लीक है, सुबह पानी कम आता है।', who: ['हनुमान प्रसाद', '+919000000206'], status: 'resolved', to: 'u-ward-1', created: at(-8, 16, 10), resolve: 'PHED से लीक ठीक करवाई।' },
  { seq: 37, session: prevSession, cat: 'water', ward: 7, text: 'नई आबादी में दो दिन से पानी नहीं आया।', who: null, status: 'assigned', to: 'u-ward-7', created: at(-7, 9, 50) },
  { seq: 38, session: prevSession, cat: 'other', ward: 3, text: 'आंगनवाड़ी केंद्र का दरवाज़ा टूटा है।', who: ['सीमा कंवर', '+919000000207'], status: 'resolved', to: 'u-ward-3', created: at(-7, 10, 15), resolve: 'नया दरवाज़ा लगवाया।' },
  { seq: 39, session: prevSession, cat: 'electricity', ward: 8, text: 'गौशाला रोड पर ट्रांसफॉर्मर से चिंगारी निकलती है।', who: ['अर्जुन लाल', '+919000000208'], status: 'rejected', created: at(-7, 11, 0), reject: 'बिजली विभाग का मामला — 1912 पर शिकायत करें' },
  { seq: 40, resPhoto: true, session: prevSession, cat: 'drain', ward: 9, text: 'मुख्य नाली जाम है।', who: ['रेखा देवी', '+919000000209'], status: 'resolved', to: 'u-ward-9', created: at(-7, 12, 40), resolve: 'नाली साफ़ करवाई।' },
  { seq: 41, session: prevSession, cat: 'road', ward: 10, text: 'खेल मैदान वाले रास्ते पर पानी भरा रहता है।', who: ['विनोद कुमार', '+919000000210'], status: 'assigned', to: 'u-ward-10', created: at(-7, 14, 5) },
  { seq: 42, session: prevSession, cat: 'water', ward: 5, text: 'पुराने कुएं के पास वाला हैंडपंप खराब है, हत्था ढीला है।', landmark: 'पुराना कुआं', who: ['बजरंग लाल', '+919000000211'], status: 'in_progress', to: 'u-ward-5', created: at(-7, 11, 42),
    notes: [[P, 'assign', 'मिस्त्री से बात करके जल्दी ठीक करवाएं।', at(-7, 14, 15)], ['u-ward-5', 'note', 'मिस्त्री ने देखा, हत्था और वॉशर बदलना है। पुर्ज़े मंगवाए हैं।', at(-6, 10, 5)], ['u-ward-5', 'status', 'पुर्ज़े आने का इंतज़ार', at(-5, 11, 5)]] },
];
// Numbers 1–30: older complaints, July–November, so the complaints dashboard has months to
// compare. Mostly resolved in 1–6 days; some by the secretary and the VDO, a few rejected.
const HISTORY: [Cat, string, string][] = [
  ['water', 'हैंडपंप से पानी नहीं आ रहा।', 'हैंडपंप ठीक करवाया।'],
  ['streetlight', 'गली की लाइट बंद है।', 'लाइट बदल दी।'],
  ['drain', 'नाली जाम है, पानी गली में भरता है।', 'नाली साफ़ करवाई।'],
  ['road', 'रास्ते में गड्ढे हैं।', 'गड्ढे भरवा दिए।'],
  ['sanitation', 'कचरा कई दिन से नहीं उठा।', 'कचरा उठवाया।'],
  ['water', 'पाइपलाइन से गंदा पानी आ रहा है।', 'पाइपलाइन की मरम्मत करवाई।'],
  ['electricity', 'खंभे का तार ढीला लटका है।', 'बिजली विभाग से ठीक करवाया।'],
  ['other', 'चौपाल की बेंच टूटी है।', 'बेंच की मरम्मत करवाई।'],
];
const perMonth = [4, 6, 5, 7, 8];   // five months ago … last month
let hseq = 1;
perMonth.forEach((n, mi) => {
  for (let i = 0; i < n; i++) {
    const [cat, text, fix] = HISTORY[(hseq * 3 + mi) % HISTORY.length];
    const ward = ((hseq * 7) % 11) + 1;
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - mi), 2 + Math.floor((i * 26) / n), 9 + (hseq % 7), (hseq * 13) % 60);
    const rejected = hseq % 9 === 0;
    const to = rejected ? undefined : hseq % 3 === 0 ? 'u-ramesh' : hseq % 4 === 0 ? 'u-vikas' : `u-ward-${ward}`;
    c.push({
      seq: hseq, session: `S-${d.toISOString().slice(0, 7)}-seed`, cat, ward, text,
      who: hseq % 7 === 0 ? null : [`ग्रामवासी ${hseq}`, `+91900000${String(300 + hseq).padStart(4, '0')}`],
      status: rejected ? 'rejected' : 'resolved', to, created: Timestamp.fromDate(d), days: 1 + ((hseq * 5) % 6),
      ...(rejected ? { reject: 'पंचायत का मामला नहीं — संबंधित विभाग को बताएं' } : { resolve: fix }),
    });
    hseq += 1;
  }
});

if (curSession) {
  c.push(
    { seq: 43, session: curSession, cat: 'water', ward: 3, text: 'वार्ड 3 में तीन दिन से नल में पानी नहीं आया।', who: ['भागचंद', '+919000000212'], status: 'assigned', priority: 'urgent', to: 'u-ward-3', created: at(0, 10, 5) },
    { seq: 44, session: curSession, cat: 'streetlight', ward: 9, text: 'खेल मैदान के पास लाइट रात भर जलती है, दिन में भी बंद नहीं होती।', who: ['पवन शर्मा', '+919000000213'], status: 'assigned', to: 'u-ward-9', created: at(0, 10, 8) },
    { seq: 45, session: curSession, cat: 'sanitation', ward: 6, text: 'गली में सफ़ाई कर्मचारी दो हफ़्ते से नहीं आया।', who: ['सरोज देवी', '+919000000214'], status: 'new', created: at(0, 10, 10) },
    { seq: 46, session: curSession, cat: 'road', ward: 10, text: 'ढाणी रोड पर पुलिया टूट गई है।', who: ['रतन लाल', '+919000000215'], status: 'new', created: at(0, 10, 11) },
    { seq: 47, session: curSession, cat: 'drain', ward: 4, text: 'मेरे घर के सामने नाली का पानी भरता है, पड़ोसी कचरा डालते हैं।', who: null, status: 'new', created: at(0, 10, 12) },
    { seq: 48, session: curSession, cat: 'road', ward: 2, text: 'स्कूल वाली गली में सड़क में बड़ा गड्ढा है।', who: ['दिनेश कुमार', '+919000000216'], status: 'new', created: at(0, 10, 14) },
    { seq: 49, session: curSession, cat: 'streetlight', ward: 9, text: 'स्कूल के सामने लाइट बंद है, शाम को अंधेरा रहता है।', who: ['सुनील मीणा', '+919000000217'], status: 'new', created: at(0, 10, 16) },
    { seq: 50, session: curSession, cat: 'drain', ward: 4, text: 'पुराने कुएं के पास की नाली 3 दिन से जाम है। गंदा पानी सड़क पर भर गया है, बच्चों को स्कूल जाने में दिक्कत हो रही है।', landmark: 'पुराने कुएं के पास', who: ['गोपाल शर्मा', '+919000000231'], verified: false, status: 'new', created: at(0, 10, 20) },
    { seq: 51, session: curSession, cat: 'other', ward: 7, text: 'वार्ड में शराब की अवैध बिक्री होती है, शाम को झगड़े होते हैं।', who: null, status: 'new', created: at(0, 12, 40) },
  );
}

const complaints = c.map((x) => {
  const number = `ACH-${thisYear}-${String(x.seq).padStart(4, '0')}`;
  // 3 h / 30 h after filing, but never later than now (this morning's complaints).
  const later = (h: number) => new Timestamp(Math.min(x.created.seconds + h * 3600, Math.floor(now.getTime() / 1000) - 60), 0);
  const assigned = x.to ? later(3) : null;
  const done = x.resolve || x.reject ? later(x.days ? x.days * 24 : 30) : null;
  const notes = [
    ...(x.to && !(x.notes ?? []).some((n) => n[1] === 'assign')
      ? [[P, 'assign', '', assigned!] as [string, 'assign', string, Timestamp]] : []),
    ...(x.notes ?? []),
    ...(x.resolve ? [[x.to!, 'status', x.resolve, done!] as [string, 'status', string, Timestamp]] : []),
    ...(x.reject ? [[P, 'reject', x.reject, done!] as [string, 'reject', string, Timestamp]] : []),
  ].map(([by, type, text, when]) => ({
    type, text,
    from: type === 'assign' ? null : type === 'reject' ? 'new' : null,
    to: type === 'assign' ? memberName(x.to!) : type === 'reject' ? 'rejected' : type === 'status' ? (x.resolve && text === x.resolve ? 'resolved' : 'in_progress') : null,
    by: actorOf(by), at: when,
  }));
  return {
    id: number,
    notes,
    doc: {
      number, year: thisYear, seq: x.seq, boxSessionId: x.session,
      category: x.cat, description: x.text, ward: x.ward, landmark: x.landmark ?? null, location: null, photos: [],
      anonymous: x.who === null, verified: x.verified ?? true,
      complainant: x.who ? { name: x.who[0], phone: x.who[1] } : null,
      status: x.status, priority: x.priority ?? 'normal',
      assigneeUid: x.to ?? null, assigneeName: x.to ? memberName(x.to) : null,
      assignedAt: assigned, assignedBy: x.to ? P : null,
      resolution: x.resolve ? { note: x.resolve, photos: x.resPhoto ? [resPhotoPath()] : [], at: done, by: x.to } : null,
      rejection: x.reject ? { reason: x.reject, at: done, by: P } : null,
      createdAt: x.created, updatedAt: done ?? notes.at(-1)?.at ?? assigned ?? x.created,
    },
  };
});

const countFor = (s: string) => {
  const list = c.filter((x) => x.session === s);
  return { total: list.length, anonymous: list.filter((x) => x.who === null).length, unverified: list.filter((x) => x.verified === false).length };
};
const oldSessions = [...new Set(c.filter((x) => x.seq < 31).map((x) => x.session))].map((id) => {
  const list = c.filter((x) => x.session === id).map((x) => x.created.toMillis());
  const open = Timestamp.fromMillis(Math.min(...list) - 3600_000);
  const shut = Timestamp.fromMillis(Math.max(...list) + 6 * 3600_000);
  return { id, openedAt: open, openedBy: { uid: P, name: memberName(P) }, closedAt: shut, closedBy: { uid: P, name: memberName(P) },
    autoClosed: false, closesAt: null, reminderSent: false, counts: countFor(id), noticeId: null };
});
const sessions = [
  ...oldSessions,
  { id: prevSession, openedAt: at(-8, 10), openedBy: { uid: P, name: memberName(P) }, closedAt: at(-7, 17), closedBy: { uid: P, name: memberName(P) },
    autoClosed: false, closesAt: null, reminderSent: false, counts: countFor(prevSession), noticeId: null },
  ...(curSession ? [{ id: curSession, openedAt: at(0, 10), openedBy: { uid: P, name: memberName(P) }, closedAt: null, closedBy: null,
    autoClosed: false, closesAt: box.closesAt, reminderSent: false, counts: countFor(curSession), noticeId: 'box-open' }] : []),
];

// ---------- activity log ----------
const CAT_HI: Record<Cat, string> = { water: 'पानी / हैंडपंप', electricity: 'बिजली', road: 'सड़क', drain: 'नाली', sanitation: 'सफ़ाई', streetlight: 'स्ट्रीट लाइट', other: 'अन्य' };
const villager = { uid: null, name: 'ग्रामवासी', role: 'villager' };
const activity = [
  { at: at(-8, 10), actor: actorOf(P), action: 'box.open', target: { type: 'box', id: prevSession }, summary: 'शिकायत पेटी खोली · सबको सूचना भेजी' },
  { at: at(-7, 17), actor: actorOf(P), action: 'box.close', target: { type: 'box', id: prevSession }, summary: `शिकायत पेटी बंद हुई — इस बार ${countFor(prevSession).total} शिकायतें` },
  ...complaints.map((x) => ({
    at: x.doc.createdAt, actor: villager, action: 'complaint.file', target: { type: 'complaint', id: x.id },
    summary: `नई शिकायत ${x.id} · ${CAT_HI[x.doc.category as Cat]} · वार्ड ${x.doc.ward}${x.doc.anonymous ? ' · गुप्त' : ''}${x.doc.verified ? '' : ' · सत्यापित नहीं'}`,
  })),
  ...complaints.flatMap((x) => x.notes.map((n) => ({
    at: n.at, actor: n.by, action: n.type === 'assign' ? 'complaint.assign' : n.type === 'reject' ? 'complaint.reject' : n.type === 'note' ? 'complaint.note' : 'complaint.status',
    target: { type: 'complaint', id: x.id },
    summary: n.type === 'assign' ? `शिकायत ${x.id} ${n.to} को सौंपी` : n.type === 'reject' ? `शिकायत ${x.id} अस्वीकार की — ${n.text}`
      : n.type === 'note' ? `${x.id} पर नोट — ${n.text}` : `${x.id} को "${n.to === 'resolved' ? 'हल' : 'प्रगति पर'}" किया — ${n.text}`,
  }))),
  ...(curSession ? [{ at: at(0, 10), actor: actorOf(P), action: 'box.open', target: { type: 'box', id: curSession }, summary: 'शिकायत पेटी खोली · सबको सूचना भेजी' }] : []),
  { at: at(-1, 16, 5), actor: actorOf(P), action: 'member.update', target: { type: 'member', id: 'u-ramesh' }, summary: 'रमेश कुमार की अनुमतियां बदलीं — सामग्री संपादन: बंद → चालू' },
  { at: at(-1, 11), actor: actorOf('u-vikas'), action: 'content.create', target: { type: 'gallery', id: 'g1' }, summary: 'गैलरी फोटो "स्वच्छता अभियान" जोड़ी' },
  { at: at(0, 9, 30), actor: actorOf('u-ramesh'), action: 'notice.create', target: { type: 'notice', id: 'n1' }, summary: 'नई सूचना बनाई — "पानी की आपूर्ति बंद रहेगी" · वार्ड 3, 4, 5, 6' },
  { at: at(0, 11, 30), actor: actorOf('u-ward-5'), action: 'content.update', target: { type: 'team', id: 't12' }, summary: 'अपनी टीम प्रोफ़ाइल बदली — पता, मिलने का समय' },
];

// ---------- write ----------
async function clear(path: string) {
  const snap = await db.collection(path).get();
  await Promise.all(snap.docs.map((d) => db.recursiveDelete(d.ref)));
}

/** Staff logins in the Auth emulator: uid = members/{uid}, phone = their number. */
async function seedAuthUsers(): Promise<number> {
  const auth = getAuth();
  try {
    const existing = await auth.listUsers(1000);
    if (existing.users.length) await auth.deleteUsers(existing.users.map((u) => u.uid));
    for (const m of members) await auth.createUser({ uid: m.id, phoneNumber: m.phone, displayName: m.name });
    return members.length;
  } catch (e) {
    console.warn(`Auth emulator not reachable, staff logins skipped: ${(e as Error).message}`);
    return 0;
  }
}

async function main() {
  for (const c of ['settings', 'notices', 'schemes', 'contacts', 'team', 'works', 'budgets', 'gallery', 'services', 'links', 'polls',
    'members', 'complaints', 'boxSessions', 'activity', 'counters', 'otp', 'otpDevices', 'statusChecks', 'wards', 'families', 'stats']) {
    await clear(c);
  }
  const userCount = await seedAuthUsers();
  const photoCount = await uploadPhotos();
  const batches: WriteBatch[] = [db.batch()];
  let n = 0;
  const put = (path: string, data: object) => {
    if (n > 0 && n % 450 === 0) batches.push(db.batch());
    batches[batches.length - 1].set(db.doc(path), data);
    n++;
  };

  put('settings/box', box);
  put('settings/village', village);
  const withId = (col: string, items: { id: string }[]) => items.forEach(({ id, ...rest }) => put(`${col}/${id}`, rest));
  withId('notices', notices);
  withId('schemes', schemes);
  withId('contacts', contacts);
  withId('team', team);
  for (const w of money.works) {
    put(`works/${w.id}`, w.doc);
    put(`works/${w.id}/private/detail`, w.priv);
  }
  put(`budgets/${FY}`, money.budget);
  put(`budgets/${FY}/private/ledger`, money.ledger);
  withId('gallery', gallery);
  withId('services', services);
  withId('links', links);
  for (const { id, results, ...poll } of polls) {
    put(`polls/${id}`, { ...poll, ...stamp });
    put(`polls/${id}/results/summary`, { ...results, updatedAt: nowTs });
  }

  withId('members', members);
  for (const x of complaints) {
    put(`complaints/${x.id}`, x.doc);
    x.notes.forEach((nt, i) => put(`complaints/${x.id}/notes/n${String(i + 1).padStart(2, '0')}`, nt));
  }
  withId('boxSessions', sessions);
  put(`counters/complaints-${thisYear}`, { seq: Math.max(...c.map((x) => x.seq)) });
  activity.forEach((a, i) => put(`activity/a${String(i + 1).padStart(3, '0')}`, a));

  // village register (panchayat only)
  const register = villageSeed();
  register.wards.forEach((w, i) => put(`wards/${i + 1}`, { ...w, updatedAt: at(-20), updatedBy: 'seed' }));
  for (const f of register.families) {
    const raw = at(-f.daysAgo, 9 + (f.daysAgo % 8), (f.daysAgo * 7) % 60);
    const when = raw.toMillis() > now.getTime() - 60_000 ? Timestamp.fromMillis(now.getTime() - 3_600_000) : raw;
    const by = { uid: f.by, name: memberName(f.by) };
    put(`families/${f.id}`, { ...f.summary, createdAt: when, createdBy: by, updatedAt: when, updatedBy: by, consent: { at: when, by: by.name } });
    put(`families/${f.id}/private/detail`, { ...f.detail, history: [{ at: when.toMillis(), by: by.name, text: `जोड़ा (${f.input.members.length} सदस्य)` }], updatedAt: when, updatedBy: by });
  }
  put('stats/village', { w: register.stats, updatedAt: nowTs });

  for (const b of batches) await b.commit();
  console.log(`Seeded ${n} documents, ${userCount} staff logins and ${photoCount} photos into ${PROJECT} (box ${boxClosed ? 'closed' : 'open'}).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

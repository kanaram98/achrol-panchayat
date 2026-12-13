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

const PROJECT = 'demo-achrol-panchayat';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= '127.0.0.1:9199';
process.env.GCLOUD_PROJECT = PROJECT;
if (!PROJECT.startsWith('demo-')) throw new Error('Seed only runs against a demo-* emulator project');

initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` });
const db = getFirestore();

const boxClosed = process.argv.includes('--box=closed');
const SEED_UID = 'seed-pradhan';

// ---------- time helpers (local time) ----------
const now = new Date();
function at(dayOffset: number, hour = 10, minute = 0): Timestamp {
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return Timestamp.fromDate(d);
}
const nowTs = Timestamp.fromDate(now);
const hi = (text: string, en?: string) => (en ? { hi: text, en } : { hi: text });
const stamp = { updatedAt: nowTs, updatedBy: SEED_UID };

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
  expiresAt: null, event: null, source: null, createdBy: SEED_UID, createdAt: n.publishedAt, updatedAt: n.publishedAt, ...n,
});
const notices = [
  notice({
    id: 'box-open', category: 'box', publishedAt: at(0, 10), source: hi('प्रधान', 'Pradhan'),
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
  address, showAddress: true, photoPath: null as string | null, message: null, hours: null, memberUid: null, order, ...stamp, ...extra,
});
const wardNames = ['सुरेश चंद', 'सीता देवी', 'भंवरलाल', 'राधा कुमारी', 'रामेश्वर प्रसाद', 'मंजू देवी', 'हरिराम', 'पूजा कुमारी', 'कैलाश चंद', 'संतोष देवी', 'महेश कुमार'];
const wardStreets = ['मंदिर वाली गली', 'स्कूल वाली गली', 'मुख्य बाज़ार', 'तालाब के पास', 'बस स्टैंड के पास', 'पुराना कुआं',
  'नई आबादी', 'गौशाला रोड', 'पानी की टंकी के पास', 'खेल मैदान के पास', 'ढाणी रोड'];
const office = 'ग्राम पंचायत भवन, अचरोल (कार्यालय)';
const team = [
  person('head', 'श्रीमती सुनीता देवी', ['सरपंच', 'Sarpanch'], '+919000000001', 'मकान नं. 12, मुख्य बाज़ार, वार्ड 3, अचरोल', {
    message: hi('हमारा लक्ष्य है कि अचरोल का हर परिवार हर योजना का लाभ उठाए और कोई भी शिकायत बिना जवाब के न रहे।',
      'Our goal is that every family in Achrol benefits from every scheme and no complaint goes unanswered.'),
    hours: hi('सोम–शुक्र, सुबह 11 से 1', 'Mon–Fri, 11 AM to 1 PM'),
  }),
  person('office', 'मोहनलाल', ['उप-सरपंच', 'Up-Sarpanch'], '+919000000002', 'वार्ड 7, स्कूल वाली गली, अचरोल'),
  person('office', 'रमेश कुमार', ['ग्राम विकास अधिकारी', 'Village Development Officer'], '+919000000003', office, {
    hours: hi('सोम–शनि, सुबह 10 से शाम 5', 'Mon–Sat, 10 AM to 5 PM'),
  }),
  person('office', 'विकास यादव', ['रोज़गार सहायक (मनरेगा)', 'MGNREGA assistant'], '+919000000004', office),
  person('office', 'अनिल शर्मा', ['पटवारी', 'Patwari'], '+919000000005', 'पटवार भवन, अचरोल'),
  // Has turned "show my address" off: the popup shows the number but not the address.
  person('office', 'कमला देवी', ['आशा सहयोगिनी', 'ASHA worker'], '+919000000006', 'वार्ड 2, अचरोल', { showAddress: false }),
  person('office', 'गीता शर्मा', ['आंगनवाड़ी कार्यकर्ता', 'Anganwadi worker'], '+919000000007', 'आंगनवाड़ी केंद्र, वार्ड 4, अचरोल'),
  ...wardNames.map((n, i) => person('ward', n, ['वार्ड पंच', 'Ward member'], `+9190000001${String(i + 1).padStart(2, '0')}`,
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
    for (const [id, svg] of Object.entries(photos)) {
      const path = `public/team/${id}/seed.svg`;
      await bucket.file(path).save(Buffer.from(svg), { contentType: 'image/svg+xml', resumable: false });
      const p = team.find((t) => t.id === id);
      if (p) p.photoPath = path;
    }
    return Object.keys(photos).length;
  } catch (e) {
    console.warn(`Storage emulator not reachable, team photos skipped: ${(e as Error).message}`);
    return 0;
  }
}

// ---------- works & budget ----------
// Indian financial year (April–March), same rule as the app's currentFY().
const fyStart = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
const FY = `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}`;
const work = (id: string, title: string, wards: number[], fund: string, lakh: number, progress: number, status: 'planned' | 'ongoing' | 'completed', start: number, end: number | null) => ({
  id, fy: FY, title: hi(title), description: hi(''), wards, fundSource: hi(fund),
  sanctionedAmount: Math.round(lakh * 100000), spentAmount: Math.round(lakh * 100000 * progress / 100),
  progress, status, startDate: at(start), endDate: end === null ? null : at(end),
  photos: { before: [], after: [] }, ...stamp,
});
const works = [
  work('w1', 'सीसी सड़क — मंदिर से स्कूल तक', [4], '15वां वित्त आयोग', 8.5, 70, 'ongoing', -40, null),
  work('w2', 'तालाब गहरीकरण', [6], 'मनरेगा', 9.8, 55, 'ongoing', -58, null),
  work('w3', 'पक्की नाली — मुख्य बाज़ार', [2], 'राज्य वित्त आयोग', 4.2, 35, 'ongoing', -25, null),
  work('w4', 'आंगनवाड़ी भवन की छत मरम्मत', [9], 'राज्य वित्त आयोग', 1.6, 80, 'ongoing', -30, null),
  work('w5', 'सामुदायिक भवन मरम्मत', [1], '15वां वित्त आयोग', 3.1, 100, 'completed', -90, -21),
  work('w6', 'नए हैंडपंप (3 स्थान)', [7, 9, 10], 'राज्य वित्त आयोग', 2.4, 100, 'completed', -80, -35),
  work('w7', 'श्मशान घाट तक खड़ंजा', [11], 'मनरेगा', 3.6, 100, 'completed', -120, -60),
  work('w8', 'LED स्ट्रीट लाइट (40)', [], '15वां वित्त आयोग', 2.6, 0, 'planned', 30, null),
];
const budget = {
  id: FY, fy: FY,
  received: [
    { label: hi('15वां वित्त आयोग', '15th Finance Commission'), amount: 2800000 },
    { label: hi('मनरेगा', 'MGNREGA'), amount: 1620000 },
    { label: hi('राज्य वित्त आयोग', 'State Finance Commission'), amount: 1450000 },
    { label: hi('अन्य', 'Other'), amount: 370000 },
  ],
  spent: [
    { label: hi('सड़क', 'Roads'), amount: 1420000 },
    { label: hi('पेयजल', 'Drinking water'), amount: 910000 },
    { label: hi('नाली व स्वच्छता', 'Drains & sanitation'), amount: 760000 },
    { label: hi('भवन मरम्मत', 'Building repairs'), amount: 430000 },
    { label: hi('अन्य', 'Other'), amount: 350000 },
  ],
  mgnregaPersonDays: 11240,
  ...stamp,
};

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

// ---------- write ----------
async function clear(path: string) {
  const snap = await db.collection(path).get();
  await Promise.all(snap.docs.map((d) => db.recursiveDelete(d.ref)));
}

async function main() {
  for (const c of ['settings', 'notices', 'schemes', 'contacts', 'team', 'works', 'budgets', 'gallery', 'services', 'links', 'polls']) {
    await clear(c);
  }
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
  withId('works', works);
  withId('budgets', [budget]);
  withId('gallery', gallery);
  withId('services', services);
  withId('links', links);
  for (const { id, results, ...poll } of polls) {
    put(`polls/${id}`, { ...poll, ...stamp });
    put(`polls/${id}/results/summary`, { ...results, updatedAt: nowTs });
  }

  for (const b of batches) await b.commit();
  console.log(`Seeded ${n} documents and ${photoCount} photos into ${PROJECT} (box ${boxClosed ? 'closed' : 'open'}).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

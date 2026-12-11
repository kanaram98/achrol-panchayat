// The list of prototype screens: used by render.mjs and build-readme.mjs.
// id = screenshot file name, file = prototype HTML file (without .html)
export const screens = [
  { id: '01-home', file: 'index', group: 'villager', name: 'होम', en: 'Home' },
  { id: '02-home-english', file: 'home-en', group: 'villager', name: 'होम (अंग्रेज़ी)', en: 'Home (English toggle)' },
  { id: '03-more-menu', file: 'more', group: 'villager', name: 'सभी सेवाएं', en: 'All services menu' },
  { id: '04-notices', file: 'notices', group: 'villager', name: 'सूचना पट्ट', en: 'Notice board' },
  { id: '05-notice-detail', file: 'notice-detail', group: 'villager', name: 'सूचना विवरण', en: 'Notice detail (audio + share)' },
  { id: '06-schemes', file: 'schemes', group: 'villager', name: 'सरकारी योजनाएं', en: 'Government schemes' },
  { id: '07-scheme-detail', file: 'scheme-detail', group: 'villager', name: 'योजना विवरण', en: 'Scheme detail' },
  { id: '08-complaint-new', file: 'complaint', group: 'villager', name: 'शिकायत दर्ज करें', en: 'File a complaint' },
  { id: '09-complaint-track', file: 'track', group: 'villager', name: 'शिकायत की स्थिति', en: 'Track complaint' },
  { id: '10-panchayat-team', file: 'team', group: 'villager', name: 'पंचायत टीम', en: 'Panchayat team' },
  { id: '11-emergency-contacts', file: 'contacts', group: 'villager', name: 'आपातकालीन व हेल्पलाइन', en: 'Emergency & helplines' },
  { id: '12-about-village', file: 'about', group: 'villager', name: 'अचरोल के बारे में', en: 'About Achrol' },
  { id: '13-office-services', file: 'services', group: 'villager', name: 'कार्यालय सेवाएं', en: 'Office services & links' },
  { id: '14-development-works', file: 'works', group: 'villager', name: 'विकास कार्य व बजट', en: 'Development works & budget' },
  { id: '15-gallery', file: 'gallery', group: 'villager', name: 'फोटो गैलरी', en: 'Photo gallery' },
  { id: '16-polls-suggestions', file: 'polls', group: 'villager', name: 'मतदान व सुझाव', en: 'Polls & suggestions' },
  { id: '17-admin-login', file: 'admin-login', group: 'admin', name: 'स्टाफ लॉगिन', en: 'Staff login' },
  { id: '18-admin-dashboard', file: 'admin-dashboard', group: 'admin', name: 'डैशबोर्ड', en: 'Admin dashboard' },
  { id: '19-admin-complaints', file: 'admin-complaints', group: 'admin', name: 'शिकायत प्रबंधन', en: 'Complaint management' },
  { id: '20-admin-new-notice', file: 'admin-notice', group: 'admin', name: 'नई सूचना भेजें', en: 'Post notice (push + audio)' },
];

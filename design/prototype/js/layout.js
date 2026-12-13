/* Shared layout for the prototype: injects header, nav, footer and admin shell.
   Each page sets on <body>:
     data-page   – which nav item is active
     data-title  – page title (mobile app bar / admin top bar)
     data-back   – back link for inner pages (mobile shows ← title instead of logo)
     data-layout – "admin" for staff pages
     data-lang   – "en" for the English sample                                     */
(function () {
  const b = document.body;
  const page = b.dataset.page || 'home';
  const title = b.dataset.title || '';
  const back = b.dataset.back;
  const en = b.dataset.lang === 'en';
  const main = document.querySelector('main');

  const T = en ? {
    strip: 'Prototype · all names, numbers &amp; figures are dummy',
    name: '<span class="hide-m">Gram </span>Panchayat Achrol', sub: 'e-Panchayat · Jaipur, Rajasthan',
    nav: ['Home', 'Notices', 'Schemes', 'Complaint', 'Works', 'Contacts', 'More'],
    bn: ['Home', 'Notices', 'Complaint', 'Schemes', 'More'],
    login: 'Staff login'
  } : {
    strip: 'प्रोटोटाइप डिज़ाइन · सभी नाम, नंबर और आंकड़े डमी हैं',
    name: 'ग्राम पंचायत अचरोल', sub: 'ई-पंचायत · जिला जयपुर, राजस्थान',
    nav: ['होम', 'सूचनाएं', 'योजनाएं', 'शिकायत', 'विकास कार्य', 'संपर्क', 'और'],
    bn: ['होम', 'सूचना', 'शिकायत', 'योजना', 'और'],
    login: 'स्टाफ लॉगिन'
  };
  const home = en ? 'home-en.html' : 'index.html';

  const group = {
    home: 'home', notices: 'notices', 'notice-detail': 'notices',
    schemes: 'schemes', 'scheme-detail': 'schemes',
    complaint: 'complaint', 'complaint-done': 'complaint', 'complaint-limit': 'complaint', 'complaint-closed': 'complaint',
    'complaint-otp': 'complaint', 'complaint-otp-help': 'complaint', 'complaint-form': 'complaint', 'complaint-anon': 'complaint',
    works: 'works', contacts: 'contacts', team: 'more', about: 'more',
    services: 'more', gallery: 'more', polls: 'more', more: 'more'
  }[page] || 'more';
  const on = (g) => (g === group ? ' on' : '');
  const strip = `<div class="proto-strip">${T.strip}</div>`;

  /* ---------------- popup over another page ----------------
     The page behind is an <iframe class="bg-page"> with its own header, so nothing is added here. */
  if (b.dataset.layout === 'overlay') { /* nothing to inject */ }

  /* ---------------- standalone (login) ---------------- */
  else if (b.dataset.layout === 'none') {
    b.insertAdjacentHTML('afterbegin', strip);
  }

  /* ---------------- villager (public) layout ---------------- */
  else if (b.dataset.layout !== 'admin') {
    if (back) b.classList.add('has-back');
    const header = `
${strip}
<header class="appbar"><div class="container">
  <a class="brand" href="${home}"><div class="logo">अ</div>
    <div><div class="brand-name">${T.name}</div><div class="brand-sub">${T.sub}</div></div></a>
  <a class="back-title" href="${back || home}"><i data-lucide="arrow-left"></i><span class="t">${title}</span></a>
  <nav class="topnav">
    <a class="${on('home')}" href="${home}">${T.nav[0]}</a>
    <a class="${on('notices')}" href="notices.html">${T.nav[1]}</a>
    <a class="${on('schemes')}" href="schemes.html">${T.nav[2]}</a>
    <a class="${on('complaint')}" href="complaint.html">${T.nav[3]}</a>
    <a class="opt${on('works')}" href="works.html">${T.nav[4]}</a>
    <a class="opt${on('contacts')}" href="contacts.html">${T.nav[5]}</a>
    <a class="${on('more')}" href="more.html">${T.nav[6]}</a>
  </nav>
  <div class="spacer"></div>
  <div class="lang" title="भाषा / Language"><span class="${en ? '' : 'on'}">हिं</span><span class="${en ? 'on' : ''}">EN</span></div>
  <a class="icon-btn" href="notices.html" aria-label="सूचनाएं"><i data-lucide="bell"></i><span class="dot"></span></a>
  <a class="btn btn-outline btn-sm hide-m" href="admin-login.html"><i data-lucide="log-in"></i>${T.login}</a>
</div></header>`;

    const bottom = `
<nav class="bottomnav">
  <a class="${on('home')}" href="${home}"><span class="ic"><i data-lucide="house"></i></span>${T.bn[0]}</a>
  <a class="${on('notices')}" href="notices.html"><span class="ic"><i data-lucide="megaphone"></i></span>${T.bn[1]}</a>
  <a class="cta${on('complaint')}" href="complaint.html"><span class="ic"><i data-lucide="message-square-warning"></i></span>${T.bn[2]}</a>
  <a class="${on('schemes')}" href="schemes.html"><span class="ic"><i data-lucide="scroll-text"></i></span>${T.bn[3]}</a>
  <a class="${on('more')}${group === 'works' || group === 'contacts' ? ' on' : ''}" href="more.html"><span class="ic"><i data-lucide="layout-grid"></i></span>${T.bn[4]}</a>
</nav>`;

    const footer = en ? `
<footer class="site-footer"><div class="container">
  <div class="fgrid">
    <div><div class="row"><div class="logo">अ</div><div><div class="bold" style="color:#fff">Gram Panchayat Achrol</div><div class="xs">Digital information &amp; service platform</div></div></div>
      <p style="margin-top:12px">Panchayat Bhawan, Achrol, Jaipur, Rajasthan</p></div>
    <div><h4>Services</h4><a href="complaint.html">File a complaint</a><a href="complaint-closed.html">Complaint box timings</a><a href="services.html">Certificates</a><a href="schemes.html">Schemes</a></div>
    <div><h4>Information</h4><a href="about.html">About Achrol</a><a href="team.html">Panchayat team</a><a href="works.html">Development works</a><a href="gallery.html">Gallery</a></div>
    <div><h4>Office</h4><p>Mon–Sat · 10:00 AM – 5:00 PM</p><p>+91 90000 00000</p><p>office@achrol.example</p></div>
  </div>
  <div class="fbottom"><span>© 2026 Gram Panchayat Achrol · Prototype (dummy data)</span><span>Last updated: 11 Dec 2026</span></div>
</div></footer>` : `
<footer class="site-footer"><div class="container">
  <div class="fgrid">
    <div><div class="row"><div class="logo">अ</div><div><div class="bold" style="color:#fff">ग्राम पंचायत अचरोल</div><div class="xs">डिजिटल सूचना एवं सेवा मंच</div></div></div>
      <p style="margin-top:12px">पंचायत भवन, अचरोल, जिला जयपुर, राजस्थान</p></div>
    <div><h4>सेवाएं</h4><a href="complaint.html">शिकायत दर्ज करें</a><a href="complaint-closed.html">शिकायत पेटी कब खुलेगी</a><a href="services.html">प्रमाण पत्र सेवाएं</a><a href="schemes.html">सरकारी योजनाएं</a></div>
    <div><h4>जानकारी</h4><a href="about.html">अचरोल के बारे में</a><a href="team.html">पंचायत टीम</a><a href="works.html">विकास कार्य</a><a href="gallery.html">फोटो गैलरी</a></div>
    <div><h4>कार्यालय</h4><p>सोम–शनि · सुबह 10 से शाम 5 बजे</p><p>+91 90000 00000</p><p>office@achrol.example</p></div>
  </div>
  <div class="fbottom"><span>© 2026 ग्राम पंचायत अचरोल · प्रोटोटाइप (डमी डेटा)</span><span>अंतिम अपडेट: 11 दिसंबर 2026</span></div>
</div></footer>`;

    main.insertAdjacentHTML('beforebegin', header);
    main.insertAdjacentHTML('afterend', footer + bottom);
  }

  /* ---------------- admin (staff) layout ----------------
     data-role picks who is logged in, which decides the menu:
       pradhan – full access (only role that can delete, manage members, grant permissions)
       staff   – only what the Pradhan has allowed (here: post notices, complaint box, content)
       ward    – ward member: sees all complaints, updates the ones assigned to them      */
  else {
    b.classList.add('admin-body');
    const role = b.dataset.role || 'pradhan';
    const aon = (p) => (p === page ? ' on' : '');
    const link = (p, href, icon, label, extra = '') =>
      `<a class="${aon(p)}" href="${href}"><i data-lucide="${icon}"></i>${label}${extra}</a>`;
    const boxDot = '<span class="count" style="background:#2fa36b">खुली</span>';

    const people = {
      pradhan: { av: 'सु', cls: 'av1', name: 'सुनीता देवी', post: 'सरपंच (प्रधान)', badge: '<span class="tag gold"><i data-lucide="crown"></i>प्रधान · पूर्ण अधिकार</span>' },
      staff: { av: 'रा', cls: 'av4', name: 'रमेश कुमार', post: 'ग्राम विकास अधिकारी', badge: '<span class="tag"><i data-lucide="key-round"></i>स्टाफ · सीमित अनुमति</span>' },
      ward: { av: 'रा', cls: 'av6', name: 'रामेश्वर प्रसाद', post: 'वार्ड पंच · वार्ड 5', badge: '<span class="tag blue-tag"><i data-lucide="map-pin"></i>वार्ड पंच</span>' },
    };
    const me = people[role];

    const menus = {
      pradhan: `
        ${link('dash', 'admin-dashboard.html', 'layout-dashboard', 'डैशबोर्ड')}
        ${link('complaints', 'admin-complaints.html', 'inbox', 'शिकायतें', '<span class="count">12</span>')}
        ${link('box', 'admin-box.html', 'archive', 'शिकायत पेटी', boxDot)}
        ${link('notice-new', 'admin-notice.html', 'megaphone', 'सूचनाएं')}
        ${link('report', 'admin-report.html', 'file-chart-column', 'ग्राम सभा रिपोर्ट')}
        <div class="navlabel">गांव</div>
        ${link('wards', 'admin-wards.html', 'map', 'वार्ड')}
        ${link('families', 'admin-families.html', 'house', 'परिवार रजिस्टर')}
        <div class="navlabel">विकास</div>
        ${link('works', 'admin-works.html', 'hammer', 'विकास कार्य')}
        ${link('budget', 'admin-budget.html', 'indian-rupee', 'बजट')}
        <div class="navlabel">सामग्री</div>
        ${link('content', 'admin-content.html', 'files', 'योजनाएं, गैलरी, संपर्क…')}${link('polls', 'admin-polls.html', 'vote', 'मतदान')}
        <div class="navlabel">केवल प्रधान</div>
        ${link('users', 'admin-users.html', 'user-cog', 'सदस्य व अनुमतियां')}
        ${link('activity', 'admin-activity.html', 'history', 'गतिविधि लॉग')}
        ${link('transfer', 'admin-transfer.html', 'repeat', 'प्रधान पद सौंपें')}
        <div class="navlabel">आप</div>
        ${link('profile', 'admin-profile.html', 'circle-user-round', 'मेरी प्रोफ़ाइल')}`,
      staff: `
        ${link('notice-new', 'admin-notice.html', 'megaphone', 'सूचनाएं')}
        ${link('box', 'admin-box.html', 'archive', 'शिकायत पेटी', boxDot)}
        <div class="navlabel">गांव</div>
        ${link('wards', 'admin-wards.html', 'map', 'वार्ड')}
        ${link('families', 'admin-families.html', 'house', 'परिवार रजिस्टर')}
        <div class="navlabel">सामग्री</div>
        ${link('content', 'admin-content.html', 'files', 'योजनाएं, गैलरी, संपर्क…')}
        <div class="navlabel">आप</div>
        ${link('profile', 'admin-profile.html', 'circle-user-round', 'मेरी प्रोफ़ाइल')}
        <div class="navlabel">आपकी अनुमतियां</div>
        <div class="xs" style="padding:2px 12px;color:#9fbfae;line-height:1.7">सूचना पोस्ट करना · शिकायत पेटी खोलना/बंद करना · सामग्री संपादन · परिवार रजिस्टर<br>(प्रधान द्वारा दी गई)</div>`,
      ward: `
        ${link('ward-mine', 'admin-ward.html', 'clipboard-list', 'मुझे सौंपी गईं', '<span class="count">3</span>')}
        ${link('x', '#', 'inbox', 'सभी शिकायतें')}
        <div class="navlabel">आप</div>
        ${link('profile', 'admin-profile.html', 'circle-user-round', 'मेरी प्रोफ़ाइल')}
        <div class="navlabel">आपकी अनुमतियां</div>
        <div class="xs" style="padding:2px 12px;color:#9fbfae;line-height:1.7">सभी शिकायतें देखना · सौंपी गई शिकायत अपडेट करना</div>`,
    };

    const bottoms = {
      pradhan: [['dash', 'admin-dashboard.html', 'layout-dashboard', 'डैशबोर्ड'], ['complaints', 'admin-complaints.html', 'inbox', 'शिकायतें'],
        ['box', 'admin-box.html', 'archive', 'पेटी', 'cta'], ['users', 'admin-users.html', 'user-cog', 'सदस्य'], ['x', '#', 'menu', 'और']],
      staff: [['notice-new', 'admin-notice.html', 'megaphone', 'सूचनाएं'], ['x', 'admin-notice.html', 'plus', 'नई सूचना', 'cta'],
        ['box', 'admin-box.html', 'archive', 'पेटी'], ['x', '#', 'menu', 'और']],
      ward: [['ward-mine', 'admin-ward.html', 'clipboard-list', 'मेरी शिकायतें'], ['x', '#', 'inbox', 'सभी शिकायतें'], ['profile', 'admin-profile.html', 'circle-user-round', 'प्रोफ़ाइल']],
    }[role];

    const shell = document.createElement('div');
    shell.className = 'admin-shell';
    shell.innerHTML = `
<aside class="sidebar">
  <div class="brand"><div class="logo">अ</div><div><div class="brand-name">ई-पंचायत अचरोल</div><div class="brand-sub">स्टाफ पैनल</div></div></div>
  <nav>${menus[role]}</nav>
  <div class="me"><div class="avatar ${me.cls}" style="width:38px;height:38px;font-size:14px">${me.av}</div>
    <div style="min-width:0"><div class="semi small" style="color:#fff">${me.name}</div><div class="xs" style="color:#9fbfae">${me.post}</div></div>
    <i data-lucide="log-out" style="margin-left:auto"></i></div>
</aside>
<div class="admin-col">
  <header class="admin-top"><div class="in">
    <div class="brand only-m"><div class="logo" style="width:36px;height:36px;font-size:19px">अ</div></div>
    <div class="admin-title"><h1>${title}</h1></div>
    <span class="hide-m">${me.badge}</span>
    <div class="spacer" style="flex:1"></div>
    ${role === 'ward' ? '' : '<div class="search hide-m" style="min-height:42px;width:260px"><i data-lucide="search"></i><span class="small">शिकायत नंबर या नाम खोजें…</span></div>'}
    <a class="icon-btn" href="#"><i data-lucide="bell"></i><span class="dot"></span></a>
    <div class="avatar ${me.cls} hide-m" style="width:40px;height:40px;font-size:14px">${me.av}</div>
  </div></header>
</div>`;
    main.className = (main.className + ' admin-main').trim();
    main.replaceWith(shell);
    shell.querySelector('.admin-col').appendChild(main);
    shell.insertAdjacentHTML('beforebegin', strip);
    shell.insertAdjacentHTML('afterend', `
<nav class="bottomnav" style="grid-template-columns:repeat(${bottoms.length},1fr)">
  ${bottoms.map(([p, href, icon, label, cta]) => `<a class="${cta || ''}${aon(p)}" href="${href}"><span class="ic"><i data-lucide="${icon}"></i></span>${label}</a>`).join('')}
</nav>`);
  }

  if (window.lucide) lucide.createIcons();
})();

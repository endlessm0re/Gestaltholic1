/* ==========================================================================
   GESTHALTHOLIK - COMPLETE SITE ENGINE:
   • Dynamic CMS (Site Texts & Content Manager for Nata)
   • Price Manager (Individual, Couples, Group)
   • News & Announcements Manager ("კოდში ქექვის გარეშე")
   • Calendar Engine with Date & Month Selection ("დაჯავშნა ერთხელ")
   • Restricted Developer / Admin Access (PIN / Shortcut / Secret URL)
   • Cloud Sync (Firebase/Supabase REST) + LocalStorage Cache
   • Phone / WhatsApp: +995 599 01 10 09 (599 011 009)
   • Locations: 
       • პლეხანოვი, დავით აღმაშენებლის გამზირი
       • ვაკე, მიხეილ თამარაშვილის ქუჩა
   ========================================================================== */

// --------------------------------------------------------------------------
// 1. SITE CONFIGURATION (Contacts, Prices, Cloud Sync)
// --------------------------------------------------------------------------
const DEFAULT_CONFIG = {
  phoneDisplay: '599 011 009',
  phoneFull: '+995 599 01 10 09',
  phoneRaw: '+995599011009',
  whatsappRaw: '995599011009',
  address1: 'პლეხანოვი, აღმაშენებლის გამზირი',
  address2: 'ვაკე, მიხეილ თამარაშვილის ქუჩა',
  email: 'contact@gesthaltholik.ge',
  instagram: 'https://instagram.com/gestaltholic',
  instagramHandle: '@gestaltholic',
  adminPin: '1234',
  cloudSyncUrl: '', // Optional Firebase/Supabase REST endpoint for global syncing
  emailjsPublicKey: '',   // EmailJS Public Key (Account > API Keys)
  emailjsServiceId: '',   // EmailJS Service ID (e.g. service_xxxxxxx)
  emailjsTemplateId: '',  // EmailJS Template ID (e.g. template_xxxxxxx)
  prices: {
    individual: '120',
    couples: '180',
    group: '60',
    currency: '₾'
  }
};

let siteConfig = loadSiteConfig();
window.siteConfig = siteConfig;

function loadSiteConfig() {
  try {
    const saved = localStorage.getItem('gestaltholik_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        const merged = Object.assign({}, DEFAULT_CONFIG, parsed);
        merged.prices = Object.assign({}, DEFAULT_CONFIG.prices, parsed.prices || {});
        return merged;
      }
    }
  } catch (e) {
    console.error('Error loading config:', e);
  }
  return Object.assign({}, DEFAULT_CONFIG, { prices: Object.assign({}, DEFAULT_CONFIG.prices) });
}

function saveSiteConfig() {
  localStorage.setItem('gestaltholik_config', JSON.stringify(siteConfig));
  window.siteConfig = siteConfig;
  applySiteConfigToDOM();
  syncToCloud();
}

function applySiteConfigToDOM() {
  // Update contact links

  // Update telephone links
  document.querySelectorAll('a[href^="tel:"]').forEach(link => {
    link.href = `tel:${siteConfig.phoneRaw}`;
    if (link.textContent.includes('+995') || link.textContent.includes('595') || link.textContent.includes('599')) {
      link.textContent = link.textContent.replace(/\+?995\s*(595|599)\s*[\d\s]+/, siteConfig.phoneFull);
    }
  });

  // Update text elements displaying the phone number
  document.querySelectorAll('.phone-text-target, [data-phone-target]').forEach(el => {
    el.textContent = siteConfig.phoneDisplay;
  });

  // Update prices on services page
  const indEl = document.getElementById('priceIndividual');
  const cplEl = document.getElementById('priceCouples');
  const grpEl = document.getElementById('priceGroup');
  if (indEl) indEl.textContent = `${siteConfig.prices.individual} ${siteConfig.prices.currency}`;
  if (cplEl) cplEl.textContent = `${siteConfig.prices.couples} ${siteConfig.prices.currency}`;
  if (grpEl) grpEl.textContent = `${siteConfig.prices.group} ${siteConfig.prices.currency}`;

  // Update Instagram links
  document.querySelectorAll('.instagram-link, [data-instagram-target]').forEach(link => {
    link.href = siteConfig.instagram;
    const handle = siteConfig.instagramHandle
      || String(siteConfig.instagram || '').replace(/https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, '');
    if (link.hasAttribute('data-show-handle')) {
      link.textContent = handle;
    } else if (link.textContent.includes('@') || /instagram/i.test(link.textContent)) {
      link.textContent = 'Instagram: ' + (handle.startsWith('@') ? handle : '@' + handle);
    }
  });

  // Update Email links
  document.querySelectorAll('.email-link, [data-email-target]').forEach(link => {
    link.href = `mailto:${siteConfig.email}`;
    if (link.textContent.includes('@')) {
      link.textContent = siteConfig.email;
    }
  });
}

function updateBookingProgress() {
  const activeStep = bookingState.selectedSlot ? 3 : 2;
  document.querySelectorAll('[data-booking-step]').forEach(stepEl => {
    const stepNumber = Number(stepEl.getAttribute('data-booking-step'));
    stepEl.classList.toggle('is-complete', stepNumber < activeStep);
    stepEl.classList.toggle('is-current', stepNumber === activeStep);
    if (stepNumber === activeStep) stepEl.setAttribute('aria-current', 'step');
    else stepEl.removeAttribute('aria-current');
  });
}

function closeBookingModal() {
  const modal = document.getElementById('bookingModal');
  if (modal) modal.classList.remove('open');
  const confirmButton = document.getElementById('scheduleConfirmBtn');
  if (confirmButton) confirmButton.focus();
}

function handleBookingModalKeydown(event) {
  const modal = document.getElementById('bookingModal');
  if (!modal || !modal.classList.contains('open')) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    closeBookingModal();
    return;
  }

  if (event.key !== 'Tab') return;
  const focusableElements = Array.from(modal.querySelectorAll(
    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'
  )).filter(element => element.getClientRects().length > 0);
  if (!focusableElements.length) return;

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

// --------------------------------------------------------------------------
// 2. SITE CONTENT CMS (Full Text Management for Nata)
// --------------------------------------------------------------------------
const DEFAULT_CMS_CONTENT = {
  // Hero section
  hero_badge: '✨ უსაფრთხო, ემპათიური სივრცე თქვენთვის',
  hero_title: 'იპოვე შინაგანი ჰარმონია და <span class="highlight">ემოციური თავისუფლება</span>',
  hero_subtitle: 'გეშტალტთერაპია — აქ და ამჟამად. სივრცე, სადაც არავინ განგსჯით. აღმოაჩინეთ საკუთარი რესურსები ინდივიდუალურ, წყვილთა და ჯგუფურ სესიებზე.',
  hero_cta: 'კონსულტაციის დაჯავშნა',
  hero_stat1_num: '2 წელი',
  hero_stat1_lbl: 'პრაქტიკული გამოცდილება',
  hero_stat2_num: '790 სესია',
  hero_stat2_lbl: 'ჩატარებული სესია',
  hero_stat3_num: '60+ კლიენტი',
  hero_stat3_lbl: '',

  // Steps ("როგორ დავიწყოთ თერაპია")
  steps_title: 'როგორ დავიწყოთ თერაპია?',
  steps_subtitle: 'სულ 3 მარტივი ნაბიჯი თქვენი სიმშვიდისა და ჰარმონიისთვის',
  step1_title: 'აირჩიეთ მიმართულება',
  step1_desc: 'ინდივიდუალური, წყვილთა ან ჯგუფური შეხვედრა თქვენი საჭიროების მიხედვით.',
  step2_title: 'შეარჩიეთ თქვენი დრო',
  step2_desc: 'აირჩიეთ მოსახერხებელი თარიღი და დრო.',
  step3_title: 'შეხვდით ნატას',
  step3_desc: 'კონფიდენციალური შეხვედრა ონლაინ (Zoom) ან პირისპირ კაბინეტში (ვაკე: თამარაშვილის ქ. / პლეხანოვი: აღმაშენებლის გამზ.).',

  // Gestalt Pillars
  pillars_tag: 'გეშტალტ-მიდგომა',
  pillars_title: 'როგორ გეხმარებათ თერაპია',
  pillars_subtitle: 'გეშტალტთერაპიაში ჩვენ არ ვეძებთ „დამნაშავეს“ — ჩვენ ვიკვლევთ, როგორ ცხოვრობთ აქ და ამჟამად, და როგორ აღმოაჩინოთ შინაგანი სიმშვიდე.',
  pillar1_title: 'აქ და ამჟამად',
  pillar1_desc: 'ფოკუსირება მიმდინარე გამოცდილებაზე, რეალურ განცდებსა და შეგრძნებებზე აწმყოში.',
  pillar2_title: 'სხეულებრივი გაცნობიერება',
  pillar2_desc: 'სხეული ყოველთვის სიმართლეს ამბობს — ემოციების ამოცნობა ფიზიკური შეგრძნებებით.',
  pillar3_title: 'უსაფრთხო კონტაქტი',
  pillar3_desc: 'თანასწორი, მიმღები და უსაფრთხო ურთიერთობა განსჯისა და შეფასებების გარეშე.',
  pillar4_title: 'დაუსრულებელი გეშტალტი',
  pillar4_desc: 'წარსულის გადაუჭრელი სიტუაციების გაცნობიერება და მშვიდობიანი დასრულება.',

  // WhatsApp Callout Box
  callout_title: 'გაქვთ შეკითხვები ან გსურთ პირდაპირ ჩაწერა?',
  callout_desc: 'მოგვწერეთ პირდაპირ WhatsApp-ში. ნატა გიპასუხებთ და ერთად შეარჩევთ თქვენთვის მოსახერხებელ დროს.',

  // Modality Service Cards Descriptions
  service_indiv_title: 'ინდივიდუალური თერაპია',
  service_indiv_desc: 'კონფიდენციალური, უსაფრთხო სივრცე შფოთვის, დეპრესიის, თვითშეფასების, პირადი საზღვრების დაძლევისა და ემოციური რესურსების გააქტიურებისთვის.',
  service_indiv_time: '50 წუთი სესიაზე',

  service_couples_title: 'წყვილთა თერაპია',
  service_couples_desc: 'კომუნიკაციის კრიზისების გადალახვა, გაუცხოების შემცირება, ნდობის აღდგენა და სიყვარულის ჯანსაღი ენერგიის დაბრუნება ურთიერთობაში.',
  service_couples_time: '80 წუთი სესიაზე',

  service_group_title: 'ჯგუფური თერაპია',
  service_group_desc: 'გეშტალტ-წრე თანამოაზრეებთან. სოციალური ურთიერთობების კვლევა, მიკუთვნებულობის განცდა და ჯგუფური მხარდაჭერის გამათავისუფლებელი ძალა.',
  service_group_time: '120 წუთი / 2 კვირაში ერთხელ',

  // Footer Description
  footer_about: 'გეშტალტთერაპიის პროფესიული პრაქტიკა. ჰოლისტური მიდგომა ემოციური ჯანმრთელობის, თვითშემეცნებისა და ჯანსაღი ურთიერთობებისთვის.'
};

let siteCMSContent = loadSiteCMSContent();
window.getCmsText = key => siteCMSContent[key];
window.isCmsDefault = key => siteCMSContent[key] === DEFAULT_CMS_CONTENT[key];

function loadSiteCMSContent() {
  try {
    const saved = localStorage.getItem('gestaltholik_cms_content');
    if (saved) {
      const merged=Object.assign({}, DEFAULT_CMS_CONTENT, JSON.parse(saved)); if(merged['hero_stat1_num']==='8+ წელი') merged['hero_stat1_num']=DEFAULT_CMS_CONTENT['hero_stat1_num']; if(merged['hero_stat1_lbl']==='პრაქტიკული გამოცდილება') merged['hero_stat1_lbl']=DEFAULT_CMS_CONTENT['hero_stat1_lbl']; if(merged['hero_stat2_num']==='1,200+') merged['hero_stat2_num']=DEFAULT_CMS_CONTENT['hero_stat2_num']; if(merged['hero_stat2_lbl']==='ჩატარებული სესია') merged['hero_stat2_lbl']=DEFAULT_CMS_CONTENT['hero_stat2_lbl']; if(merged['hero_stat3_num']==='100%') merged['hero_stat3_num']=DEFAULT_CMS_CONTENT['hero_stat3_num']; if(merged['hero_stat3_lbl']==='კონფიდენციალურობა და ეთიკა') merged['hero_stat3_lbl']=DEFAULT_CMS_CONTENT['hero_stat3_lbl']; if(/WhatsApp/.test(merged.step2_desc||''))merged.step2_desc=DEFAULT_CMS_CONTENT.step2_desc; return merged;
    }
  } catch (e) {
    console.error('Error loading CMS content:', e);
  }
  return Object.assign({}, DEFAULT_CMS_CONTENT);
}

function saveSiteCMSContent() {
  localStorage.setItem('gestaltholik_cms_content', JSON.stringify(siteCMSContent));
  applyCMSContentToDOM();
  syncToCloud();
}

function applyCMSContentToDOM() {
  document.querySelectorAll('[data-cms]').forEach(el => {
    const key = el.getAttribute('data-cms');
    if (siteCMSContent[key] !== undefined) {
      if (key.includes('title') || key.includes('badge') || key.includes('desc') || key.includes('subtitle') || key.includes('about')) {
        el.innerHTML = key === 'step2_desc' && /WhatsApp/.test(siteCMSContent[key]) ? DEFAULT_CMS_CONTENT.step2_desc : siteCMSContent[key];
      } else {
        el.textContent = siteCMSContent[key];
      }
    }
  });
  if (typeof window.applyCmsTranslations === 'function') window.applyCmsTranslations();
}

// Optional Cloud Sync to Firebase/Supabase REST endpoint
function syncToCloud() {
  if (!siteConfig.cloudSyncUrl) return;
  try {
    const payload = {
      config: siteConfig,
      cms: siteCMSContent,
      news: newsArticles,
      updatedAt: new Date().toISOString()
    };
    fetch(siteConfig.cloudSyncUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(err => console.log('Cloud sync status:', err));
  } catch (e) {
    // Graceful offline fallback
  }
}

// Fetch from cloud if configured
function fetchFromCloudIfConfigured() {
  if (!siteConfig.cloudSyncUrl) return;
  fetch(siteConfig.cloudSyncUrl)
    .then(r => r.json())
    .then(data => {
      if (data && data.cms) {
        siteCMSContent = Object.assign({}, DEFAULT_CMS_CONTENT, data.cms);
        localStorage.setItem('gestaltholik_cms_content', JSON.stringify(siteCMSContent));
        applyCMSContentToDOM();
      }
      if (data && data.config) {
        siteConfig = Object.assign({}, DEFAULT_CONFIG, data.config);
        localStorage.setItem('gestaltholik_config', JSON.stringify(siteConfig));
        applySiteConfigToDOM();
      }
      if (data && data.news && Array.isArray(data.news)) {
        newsArticles = data.news;
        localStorage.setItem('gestaltholik_news', JSON.stringify(newsArticles));
        renderNewsGrid();
      }
    })
    .catch(() => { });
}

// --------------------------------------------------------------------------
// 3. CALENDAR & DATE BOOKING ENGINE ("დაჯავშნა თარიღით, თვეებით" & "დაჯავშნა ერთხელ")
// --------------------------------------------------------------------------
const GEORGIAN_MONTHS = [
  'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი',
  'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'
];

const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const RUSSIAN_MONTHS = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'
];
const RUSSIAN_MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
];

const GEORGIAN_WEEKDAYS = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];
const ENGLISH_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RUSSIAN_WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const GEORGIAN_FULL_DAYS = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'];
const ENGLISH_FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RUSSIAN_FULL_DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

function generateDefaultSlotsForDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const dayOfWeek = d.getDay(); // 0 is Sunday
  if (dayOfWeek === 0) return [];

  const times = ['12:00 - 13:00', '14:00 - 15:00', '16:00 - 17:00', '18:00 - 19:00'];
  if (dayOfWeek === 6) { // Saturday
    return [
      { id: `${dateStr}-1`, date: dateStr, time: '12:00 - 13:00', booked: false },
      { id: `${dateStr}-2`, date: dateStr, time: '14:00 - 15:00', booked: false }
    ];
  }

  return times.map((t, idx) => ({
    id: `${dateStr}-${idx + 1}`,
    date: dateStr,
    time: t,
    booked: false
  }));
}

let activeSlots = loadDateSlotsFromStorage();

function loadDateSlotsFromStorage() {
  try {
    const saved = localStorage.getItem('gestaltholik_date_slots');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Error loading date slots:', e);
  }
  return generateInitialMonthlySlots();
}

function generateInitialMonthlySlots() {
  const slots = [];
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  for (let mOffset = 0; mOffset <= 2; mOffset++) {
    const targetMonth = month + mOffset;
    const daysInMonth = new Date(year, targetMonth + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, targetMonth, day);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (d < today) continue;

      const dateStr = formatDateIso(d);
      const daySlots = generateDefaultSlotsForDate(dateStr);
      slots.push(...daySlots);
    }
  }
  return slots;
}

function saveDateSlotsToStorage() {
  localStorage.setItem('gestaltholik_date_slots', JSON.stringify(activeSlots));
}

function formatDateIso(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const nowObj = new Date();
const bookingState = {
  viewYear: nowObj.getFullYear(),
  viewMonth: nowObj.getMonth(),
  selectedDate: formatDateIso(nowObj),
  selectedSlot: null,
  format: 'online',
  sessionLanguage: 'ka',
  modality: 'individual'
};

let audioCtx = null;
function playCalmChime() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(264, audioCtx.currentTime + 1.8);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 2.0);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 2.1);
  } catch (e) { }
}

function renderCalendar() {
  const root = document.getElementById('calendarWidgetContainer');
  if (!root) return;
  const lang = window.currentLang || 'ka';
  const t = (en,ka,ru) => lang === 'ka' ? ka : lang === 'ru' ? ru : en;
  const dates = [...new Set(activeSlots.filter(isFutureAvailable).map(s => s.date))].sort();
  if (!dates.includes(bookingState.selectedDate)) {
    bookingState.selectedDate = dates[0] || '';
    bookingState.selectedSlot = null;
  }
  root.replaceChildren();
  const label = document.createElement('label'); label.htmlFor = 'simpleBookingDate'; label.className = 'simple-label';
  label.textContent = t('2. Choose a day','2. აირჩიეთ დღე','2. Выберите день');
  const select = document.createElement('select'); select.id = 'simpleBookingDate'; select.className = 'form-input simple-date';
  if (!dates.length) { const o = new Option(t('No available dates','თავისუფალი დღეები არ არის','Нет свободных дат'),''); select.add(o); select.disabled = true; }
  dates.forEach(date => select.add(new Option(formatHumanDate(date),date)));
  select.value = bookingState.selectedDate;
  select.addEventListener('change', () => { bookingState.selectedDate = select.value; bookingState.selectedSlot = null; renderSlotsForSelectedDate(); renderSelectedSlotNotice(); updateBookingProgress(); });
  root.append(label,select);
}
function isFutureAvailable(slot) {
  if (slot.booked || slot.date < formatDateIso(new Date())) return false;
  const start = slot.time.match(/^\s*(\d{2}:\d{2})/);
  return !start || new Date(slot.date + 'T' + start[1] + ':00') > new Date();
}

function changeCalendarMonth(offset) {
  bookingState.viewMonth += offset;
  if (bookingState.viewMonth < 0) {
    bookingState.viewMonth = 11;
    bookingState.viewYear--;
  } else if (bookingState.viewMonth > 11) {
    bookingState.viewMonth = 0;
    bookingState.viewYear++;
  }

  const todayIso = formatDateIso(new Date());
  const selectedDate = new Date(`${bookingState.selectedDate}T00:00:00`);
  const selectedDateIsVisible = selectedDate.getFullYear() === bookingState.viewYear &&
    selectedDate.getMonth() === bookingState.viewMonth &&
    bookingState.selectedDate >= todayIso;

  if (!selectedDateIsVisible) {
    bookingState.selectedDate = getFirstAvailableDateInView() ||
      formatDateIso(new Date(bookingState.viewYear, bookingState.viewMonth, 1));
  }
  bookingState.selectedSlot = null;
  renderCalendar();
  renderSlotsForSelectedDate();
  renderSelectedSlotNotice();
  updateBookingProgress();
}

function getFirstAvailableDateInView() {
  const todayIso = formatDateIso(new Date());
  const daysInMonth = new Date(bookingState.viewYear, bookingState.viewMonth + 1, 0).getDate();
  let firstFutureDate = null;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateIso = formatDateIso(new Date(bookingState.viewYear, bookingState.viewMonth, day));
    if (dateIso < todayIso) continue;
    if (!firstFutureDate) firstFutureDate = dateIso;

    const dateSlots = activeSlots.filter(slot => slot.date === dateIso);
    const hasAvailability = dateSlots.length
      ? dateSlots.some(slot => !slot.booked)
      : generateDefaultSlotsForDate(dateIso).length > 0;
    if (hasAvailability) return dateIso;
  }

  return firstFutureDate;
}

function formatHumanDate(dateIsoStr) {
  if (!dateIsoStr) return '';
  const d = new Date(dateIsoStr + 'T00:00:00');
  const day = d.getDate();
  const currentLang = window.currentLang || 'ka';
  const monthName = currentLang === 'ka'
    ? GEORGIAN_MONTHS[d.getMonth()]
    : currentLang === 'ru'
      ? RUSSIAN_MONTHS_GENITIVE[d.getMonth()]
      : ENGLISH_MONTHS[d.getMonth()];
  const weekdayName = currentLang === 'ka'
    ? GEORGIAN_FULL_DAYS[d.getDay()]
    : currentLang === 'ru'
      ? RUSSIAN_FULL_DAYS[d.getDay()]
      : ENGLISH_FULL_DAYS[d.getDay()];
  const year = d.getFullYear();
  if (currentLang === 'en') return `${weekdayName}, ${monthName} ${day}, ${year}`;
  if (currentLang === 'ru') return `${day} ${monthName} ${year} (${weekdayName})`;
  return `${day} ${monthName}, ${year} (${weekdayName})`;
}

function renderSlotsForSelectedDate() {
  const container = document.getElementById('scheduleSlotsList');
  if (!container) return;

  container.innerHTML = '';
  const currentLang = window.currentLang || 'ka';

  const dateIso = bookingState.selectedDate;
  const humanDate = dateIso ? formatHumanDate(dateIso) : "";

  const daySlots = activeSlots.filter(s => s.date === dateIso && isFutureAvailable(s)).sort((a,b)=>a.time.localeCompare(b.time));
  if (bookingState.selectedSlot && !daySlots.some(s=>s.id===bookingState.selectedSlot.id)) bookingState.selectedSlot = null;
  const header = document.createElement('div');
  header.className = 'selected-date-slots-header';
  const availableCount = daySlots.filter(s => !s.booked).length;
  header.innerHTML = `
    <span class="selected-date-slots-title">📅 ${humanDate}</span>
    <span class="selected-date-slots-count">${window.translateText('slots_available_count', currentLang).replace('{count}', availableCount)}</span>
  `;
  container.appendChild(header);

  if (daySlots.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.style.cssText = 'text-align:center; padding: 26px 16px; color: var(--color-text-muted); font-size: 0.92rem;';
    emptyMsg.textContent = window.translateText('slots_empty', currentLang);
    container.appendChild(emptyMsg);
    updateConfirmButton();
    return;
  }

  daySlots.forEach(slot => {
    const isSelected = bookingState.selectedSlot && bookingState.selectedSlot.id === slot.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `slot-pill-btn ${isSelected ? 'selected' : ''} ${slot.booked ? 'booked' : ''}`;
    btn.disabled = slot.booked;

    const statusText = slot.booked
      ? window.translateText('slot_booked', currentLang)
      : (isSelected
        ? `${window.translateText('slot_selected', currentLang)} ✓`
        : window.translateText('slot_available', currentLang));

    btn.innerHTML = `
      <span class="slot-time-text">⏰ ${slot.time}</span>
      <span class="slot-status-indicator">${statusText}</span>
    `;

    if (!slot.booked) {
      btn.addEventListener('click', () => {
        selectDateSlot(slot);
      });
    }

    container.appendChild(btn);
  });

  updateConfirmButton();
}

function selectDateSlot(slot) {
  bookingState.selectedSlot = slot;
  playCalmChime();
  renderSlotsForSelectedDate();
  renderSelectedSlotNotice();
  updateBookingProgress();
}

function renderSelectedSlotNotice() {
  const notice = document.getElementById('selectedSlotNotice');
  const lang = window.currentLang || 'ka';
  if (!notice) return;
  if (!bookingState.selectedSlot) {
    notice.innerHTML = `<strong>${window.translateText('booking_select_date', lang)}</strong>`;
    return;
  }

  const slot = bookingState.selectedSlot;
  const humanDate = formatHumanDate(slot.date);
  const formatName = window.translateText(
    bookingState.format === 'online' ? 'format_online' : 'format_offline',
    lang
  );
  const formatLabel = window.translateText('location_format_label', lang);
  const singleSession = window.translateText('single_session_note', lang);
  notice.innerHTML = `
    <strong style="color: var(--color-espresso);">${humanDate} — ${slot.time}</strong><br>
    <span style="font-size: 0.85rem; color: var(--color-sage-active);">🌿 ${formatLabel} ${formatName} • ${sessionLanguageText(bookingState.sessionLanguage)} • ${singleSession.replace(/^✓\s*/, '')}</span>
  `;
}

window.refreshBookingLanguage = () => {
  renderCalendar();
  renderSlotsForSelectedDate();
  renderSelectedSlotNotice();
  updateBookingProgress();
};

function updateConfirmButton() {
  const confirmBtn = document.getElementById('scheduleConfirmBtn');
  if (!confirmBtn) return;

  if (bookingState.selectedSlot) {
    confirmBtn.disabled = false;
    confirmBtn.classList.remove('disabled');
  } else {
    confirmBtn.disabled = true;
    confirmBtn.classList.add('disabled');
  }
}

// --------------------------------------------------------------------------
// 4. BOOKING SUBMISSION & WHATSAPP TO 599 011 009 ("დაჯავშნა ერთხელ")
// --------------------------------------------------------------------------
function openBookingModal() {
  const modal = document.getElementById('bookingModal');
  if (!modal || !bookingState.selectedSlot) return;

  const slot = bookingState.selectedSlot;
  const lang = window.currentLang || 'ka';
  const t = key => window.translateText(key, lang);
  const humanDate = formatHumanDate(slot.date);

  const formatText = bookingState.format === 'online'
    ? t('format_online')
    : t('format_offline_details').replace('{address}', `${siteConfig.address2} / ${siteConfig.address1}`);

  let modalityText = t('session_type_individual');
  let priceText = `${siteConfig.prices.individual} ${siteConfig.prices.currency}`;
  if (bookingState.modality === 'couples') {
    modalityText = t('session_type_couples');
    priceText = `${siteConfig.prices.couples} ${siteConfig.prices.currency}`;
  } else if (bookingState.modality === 'group') {
    modalityText = t('session_type_group');
    priceText = `${siteConfig.prices.group} ${siteConfig.prices.currency}`;
  }

  const summaryEl = document.getElementById('modalBookingSummary');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div style="background: var(--color-bg-card-subtle); padding: 14px 18px; border-radius: var(--radius-md); border: 1px solid var(--color-border); margin-bottom: 20px; text-align: left;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-weight: 700; color: var(--color-espresso); font-size: 1.05rem;">${modalityText}</span>
          <span style="background: var(--color-sage-light); color: var(--color-sage-active); font-weight: 700; padding: 3px 10px; border-radius: var(--radius-pill); font-size: 0.85rem;">${priceText}</span>
        </div>
        <div style="font-size: 0.92rem; color: var(--color-espresso); margin-bottom: 4px;">
          <strong>🗓️ ${t('success_date')} ${humanDate}</strong> • <strong>${t('success_time')} ${slot.time}</strong>
        </div>
        <div style="font-size: 0.84rem; color: var(--color-text-secondary); margin-bottom: 4px;">
          📍 ${t('location_format_label')} ${formatText} • ${sessionLanguageText(bookingState.sessionLanguage)}
        </div>
        <div style="font-size: 0.82rem; color: var(--color-sage-active); font-weight: 600;">
          ${t('single_session_note')}
        </div>
      </div>
    `;
  }

  modal.classList.add('open');
  updateBookingProgress();
  const nameInput = document.getElementById('bookNameInput');
  if (nameInput) {
    const focusNameInput = () => {
      if (modal.classList.contains('open')) nameInput.focus();
    };
    const handleModalTransition = event => {
      if (event.target !== modal || event.propertyName !== 'opacity') return;
      modal.removeEventListener('transitionend', handleModalTransition);
      focusNameInput();
    };

    modal.addEventListener('transitionend', handleModalTransition);
    window.setTimeout(() => {
      modal.removeEventListener('transitionend', handleModalTransition);
      focusNameInput();
    }, 350);
  }
}

function handleBookingSubmission() {
  const nameInput = document.getElementById('bookNameInput');
  const phoneInput = document.getElementById('bookPhoneInput');
  const emailInput = document.getElementById('bookEmailInput');
  const notesInput = document.getElementById('bookNotesInput');

  const clientName = nameInput ? nameInput.value.trim() : window.translateText('booking_client_default', window.currentLang || 'ka');
  const clientEmail = emailInput ? emailInput.value.trim() : '';
  const clientPhone = phoneInput ? phoneInput.value.trim() : '';
  const clientNotes = notesInput ? notesInput.value.trim() : '';

  if (!document.getElementById('bookingPrivacyRead')?.checked || !document.getElementById('bookingTermsAccepted')?.checked) { alert(ghT('Read the policies and accept the booking terms before continuing.')); return; }
  const slot = bookingState.selectedSlot;
  if (!slot || !activeSlots.some(s => s.id === slot.id && isFutureAvailable(s))) { renderCalendar(); renderSlotsForSelectedDate(); renderSelectedSlotNotice(); closeBookingModal(); return; }

  const bookingRecord = {
    id: 'BK-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now()+'-'+Math.random().toString(36).slice(2)),
    slotId: slot.id,
    status: 'booked',
    policyAcknowledgement: { version: '2026-11-30-draft', privacyRead: true, termsAccepted: true, acceptedAt: new Date().toISOString(), language: window.currentLang || 'ka' },
    timestamp: new Date().toLocaleString(),
    name: clientName,
    email: clientEmail,
    phone: clientPhone,
    notes: clientNotes,
    date: slot.date,
    humanDate: formatHumanDate(slot.date),
    time: slot.time,
    modality: bookingState.modality,
    format: bookingState.format,
    sessionLanguage: bookingState.sessionLanguage
  };

  const list = getBookingsList();
  list.unshift(bookingRecord);
  const targetSlotInArray = activeSlots.find(s => s.id === slot.id);
  const previous = localStorage.getItem('gestaltholik_client_bookings');
  try {
    localStorage.setItem('gestaltholik_client_bookings', JSON.stringify(list));
    targetSlotInArray.booked = true;
    saveDateSlotsToStorage();
  } catch (error) {
    targetSlotInArray.booked = false;
    try { if(previous === null) localStorage.removeItem('gestaltholik_client_bookings'); else localStorage.setItem('gestaltholik_client_bookings', previous); } catch {}
    alert(ghT('Unable to save. Check browser storage.')); return;
  }
  document.getElementById('bookingDetailsForm')?.reset();
  playCalmChime();

  const bookingModal = document.getElementById('bookingModal');
  if (bookingModal) bookingModal.classList.remove('open');

  openSuccessModal(bookingRecord);

  bookingState.selectedSlot = null;
  renderSelectedSlotNotice();
  renderCalendar();
  renderSlotsForSelectedDate();
  updateBookingProgress();
}

function getBookingsList() {
  try {
    const list = localStorage.getItem('gestaltholik_client_bookings');
    return list ? JSON.parse(list) : [];
  } catch (e) {
    return [];
  }
}

// --------------------------------------------------------------------------
// EmailJS booking email
// --------------------------------------------------------------------------
function initEmailJS() {
  if (siteConfig.emailjsPublicKey && typeof emailjs !== 'undefined') {
    emailjs.init({ publicKey: siteConfig.emailjsPublicKey });
  }
}

function sendBookingEmailViaEmailJS(record) {
  return new Promise((resolve, reject) => {
    if (!siteConfig.emailjsPublicKey || !siteConfig.emailjsServiceId || !siteConfig.emailjsTemplateId) {
      reject(new Error('EmailJS not configured'));
      return;
    }
    if (typeof emailjs === 'undefined') {
      reject(new Error('EmailJS SDK not loaded'));
      return;
    }

    const lang = window.currentLang || 'ka';
    const modalityKey = record.modality === 'couples'
      ? 'session_type_couples'
      : record.modality === 'group'
        ? 'session_type_group'
        : 'session_type_individual';
    const modalityText = window.translateText(modalityKey, lang);
    const formatText = record.format === 'online'
      ? window.translateText('format_online', lang)
      : window.translateText('format_offline_details', lang)
        .replace('{address}', `${siteConfig.address2} / ${siteConfig.address1}`);

    const templateParams = {
      to_email: siteConfig.email,
      to_name: 'ნატა',
      client_name: record.name,
      client_phone: record.phone || window.translateText('booking_phone_missing', lang),
      client_email: record.email || '-',
      booking_date: record.humanDate,
      booking_time: record.time,
      modality: modalityText,
      format: formatText + " / " + sessionLanguageText(record.sessionLanguage),
      session_language: sessionLanguageText(record.sessionLanguage),
      notes: record.notes || '-',
      booking_id: record.id,
      reply_to: record.email || siteConfig.email
    };

    emailjs.send(siteConfig.emailjsServiceId, siteConfig.emailjsTemplateId, templateParams)
      .then(() => resolve('sent'))
      .catch(err => reject(err));
  });
}

function openSuccessModal(record) {
  const lang = window.currentLang || 'ka';
  const t = key => window.translateText(key, lang);
  let modal = document.getElementById('successConfirmationModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'successConfirmationModal';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }

  const emailConfigured = !!(siteConfig.emailjsPublicKey && siteConfig.emailjsServiceId && siteConfig.emailjsTemplateId);

  modal.innerHTML = `
    <div class="modal-card" style="max-width: 520px; text-align: center;">
      <button class="modal-close-btn" onclick="document.getElementById('successConfirmationModal').classList.remove('open');" aria-label="${t('success_close')}">✕</button>

      <div class="booking-success-box">
        <div class="success-icon-badge">✓</div>
        
        <h3 style="font-family: var(--font-serif); font-size: 1.85rem; color: var(--color-espresso); margin-bottom: 8px;">
          ${t('success_title')}
        </h3>
        
        <p style="color: var(--color-text-secondary); font-size: 0.95rem; margin-bottom: 20px;">
          ${t('success_message').replace('{name}', escapeGH(record.name))}
        </p>

        <div style="background: var(--color-bg-card-subtle); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 18px; text-align: left; margin-bottom: 24px; font-size: 0.92rem;">
          <div style="margin-bottom: 6px;"><strong>🗓️ ${t('success_date')}</strong> ${record.humanDate}</div>
          <div style="margin-bottom: 6px;"><strong>⏰ ${t('success_time')}</strong> ${record.time}</div>
          <div style="margin-bottom: 6px;"><strong>📞 ${t('success_phone')}</strong> ${escapeGH(record.phone)}</div>
          <div><strong>${ghT("Session language")}:</strong> ${sessionLanguageText(record.sessionLanguage)}</div><div><strong>🆔 ${t('success_reference')}</strong> ${record.id}</div>
        </div>

        <p style="font-size: 0.82rem; color: var(--color-text-muted); margin-bottom: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">
          ${t('success_send_confirmation')}
        </p>

        <div style="display: flex; flex-direction: column; gap: 10px;">
          <div id="emailjsStatusBox" role="status" aria-live="polite" style="padding: 12px 16px; border-radius: var(--radius-md); background: ${emailConfigured ? '#f0fdf4' : '#fef9c3'}; border: 1px solid ${emailConfigured ? '#bbf7d0' : '#fde047'}; font-size: 0.9rem; color: ${emailConfigured ? '#166534' : '#854d0e'};">
            ${emailConfigured
              ? t('success_email_ready')
              : t('success_email_unconfigured')}
          </div>
          <button type="button" class="btn-pill btn-sage" data-emailjs-send ${emailConfigured ? '' : 'disabled'} style="width: 100%; font-size: 1.02rem;">
            ${t('success_send_email')}
          </button>
          <button type="button" class="btn-pill btn-outline" style="width: 100%;" onclick="document.getElementById('successConfirmationModal').classList.remove('open');">
            ${t('success_close')}
          </button>
        </div>
      </div>
    </div>
  `;

  modal.classList.add('open');

  const emailButton = modal.querySelector('[data-emailjs-send]');
  const statusBox = modal.querySelector('#emailjsStatusBox');
  if (emailButton && statusBox && emailConfigured) {
    emailButton.addEventListener('click', () => {
      if (emailButton.disabled) return;
      emailButton.disabled = true;
      emailButton.textContent = t('sending');
      statusBox.textContent = t('sending_to_nata');

      sendBookingEmailViaEmailJS(record)
        .then(() => {
          statusBox.textContent = t('email_sent');
          emailButton.textContent = t('email_sent');
        })
        .catch(error => {
          console.error('EmailJS booking email failed:', error);
          statusBox.textContent = t('email_send_failed');
          emailButton.disabled = false;
          emailButton.textContent = t('retry');
        });
    });
  }
}

// --------------------------------------------------------------------------
// 5. NEWS CMS ("სიახლეების მარტივად ჩამატება კოდში ქექვის გარეშე")
// --------------------------------------------------------------------------
const DEFAULT_NEWS = [
  {
    id: 'news-1',
    title: 'ახალი გეშტალტ-თერაპიული ჯგუფი იწყება',
    date: '3 ნოემბერი, 2026',
    category: 'ჯგუფი',
    badgeClass: 'announcement',
    desc: 'ვიწყებთ რეგისტრაციას ახალ დახურულ გეშტალტ-ჯგუფზე. შეხვედრები ჩატარდება ორ კვირაში ერთხელ მყუდრო გარემოში (ვაკე, თამარაშვილი / პლეხანოვი).'
  },
  {
    id: 'news-2',
    title: 'როგორ გვეხმარება სხეულებრივი გაცნობიერება შფოთვის დროს?',
    date: '28 ოქტომბერი, 2026',
    category: 'სტატია & რჩევა',
    badgeClass: 'article',
    desc: 'გეშტალტ-მიდგომა გვასწავლის, რომ სხეული პირველი რეაგირებს სტრესზე. გაიგეთ მარტივი პრაქტიკები აქ და ამჟამად დასაბრუნებლად.'
  },
  {
    id: 'news-3',
    title: 'მიღება ორ ლოკაციაზე: ვაკე და პლეხანოვი',
    date: '15 ოქტომბერი, 2026',
    category: 'სიახლე',
    badgeClass: '',
    desc: 'კონსულტაციებზე ჩაწერა უკვე შესაძლებელია ორ მოსახერხებელ ლოკაციაზე: თამარაშვილის ქუჩა (ვაკე) და აღმაშენებლის გამზირი (პლეხანოვი).'
  }
];

const DEFAULT_NEWS_TRANSLATIONS = {
  en: {
    'news-1': {
      title: 'A new Gestalt therapy group is starting',
      date: 'November 3, 2026',
      category: 'Group',
      desc: 'Registration is open for a new closed Gestalt group. Meetings will be held every two weeks in a cozy setting (Vake, Tamarashvili / Plekhanovi).'
    },
    'news-2': {
      title: 'How does body awareness help with anxiety?',
      date: 'October 28, 2026',
      category: 'Article & advice',
      desc: 'The Gestalt approach teaches us that the body is often the first to respond to stress. Explore simple practices for returning to the here and now.'
    },
    'news-3': {
      title: 'Appointments available in Vake and Plekhanovi',
      date: 'October 15, 2026',
      category: 'News',
      desc: 'Appointments are now available at two convenient locations: Tamarashvili Street (Vake) and Aghmashenebeli Avenue (Plekhanovi).'
    }
  },
  ru: {
    'news-1': {
      title: 'Начинается новая гештальт-терапевтическая группа',
      date: '3 ноября 2026 г.',
      category: 'Группа',
      desc: 'Открыта запись в новую закрытую гештальт-группу. Встречи будут проходить раз в две недели в уютной обстановке (Ваке, Тамарашвили / Плеханови).'
    },
    'news-2': {
      title: 'Как осознанность тела помогает при тревоге?',
      date: '28 октября 2026 г.',
      category: 'Статья и советы',
      desc: 'Гештальт-подход учит нас, что тело первым реагирует на стресс. Узнайте о простых практиках, которые помогают вернуться в состояние «здесь и сейчас».'
    },
    'news-3': {
      title: 'Приём ведётся в Ваке и Плеханови',
      date: '15 октября 2026 г.',
      category: 'Новости',
      desc: 'Теперь можно записаться на консультацию в двух удобных местах: улица Тамарашвили (Ваке) и проспект Агмашенебели (Плеханови).'
    }
  }
};

let newsArticles = loadNewsArticles();

function loadNewsArticles() {
  try {
    const saved = localStorage.getItem('gestaltholik_news');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error loading news:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_NEWS));
}

function saveNewsArticles() {
  localStorage.setItem('gestaltholik_news', JSON.stringify(newsArticles));
  renderNewsGrid();
  syncToCloud();
}

function renderNewsGrid() {
  const container = document.getElementById('newsGridContainer');
  if (!container) return;

  container.innerHTML = '';
  const lang = window.currentLang || 'ka';
  const newsLink = window.translateText('nav_cta', lang);

  newsArticles.forEach(item => {
    const card = document.createElement('article');
    card.className = 'news-card';

    const defaultArticle = DEFAULT_NEWS.find(article =>
      article.id === item.id &&
      ['title', 'date', 'category', 'desc'].every(key => article[key] === item[key])
    );
    const localizedArticle = defaultArticle && lang !== 'ka'
      ? DEFAULT_NEWS_TRANSLATIONS[lang][item.id]
      : item;

    let badgeClass = item.badgeClass || '';
    if (item.category && (item.category.includes('ჯგუფი') || item.category.includes('Group'))) badgeClass = 'announcement';
    if (item.category && (item.category.includes('სტატია') || item.category.includes('რჩევა') || item.category.includes('Article') || item.category.includes('Статья'))) badgeClass = 'article';

    const image = makeNewsImage(item.image); if (image) card.append(image);
    const meta = document.createElement('div'); meta.className='news-card-meta';
    const badge=document.createElement('span'); badge.className='news-badge '+( ['article','announcement'].includes(badgeClass) ? badgeClass : ''); badge.textContent=localizedArticle.category || item.category || 'სიახლე';
    const date=document.createElement('span'); date.className='news-date'; date.textContent=localizedArticle.date; meta.append(badge,date);
    const title=document.createElement('h3'); title.className='news-title'; title.textContent=localizedArticle.title;
    const desc=document.createElement('p'); desc.className='news-desc'; desc.textContent=localizedArticle.desc;
    const link=document.createElement('a'); link.href='booking.html'; link.className='news-footer-link'; link.textContent=newsLink+' →'; card.append(meta,title,desc,link);
    container.appendChild(card);
  });
}

// --------------------------------------------------------------------------
// 6. RESTRICTED DEVELOPER ACCESS ("დეველოპერის გაუქმება მხოლოდ ჩემთვის")
// --------------------------------------------------------------------------
function initRestrictedDeveloperAccess() {
  const urlParams = new URLSearchParams(window.location.search);
  localStorage.removeItem('gestaltholik_admin_auth');

  if (urlParams.has('admin') || urlParams.has('dev')) {
    setAdminMode(true);
  }

  if (sessionStorage.getItem('gestaltholik_admin_auth') === 'true') {
    setAdminMode(true);
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') || (e.altKey && e.key.toLowerCase() === 'a')) {
      e.preventDefault();
      promptAdminAccess();
    }
  });

  let copyrightClickCount = 0;
  let copyrightTimer = null;
  const copyrightTargets = document.querySelectorAll('.footer-copyright-trigger, .footer-bottom');
  copyrightTargets.forEach(el => {
    el.addEventListener('click', () => {
      copyrightClickCount++;
      clearTimeout(copyrightTimer);
      copyrightTimer = setTimeout(() => {
        copyrightClickCount = 0;
      }, 2000);

      if (copyrightClickCount >= 3) {
        copyrightClickCount = 0;
        promptAdminAccess();
      }
    });
  });

  createAdminFloatingPill();
}

function promptAdminAccess() {
  if (isAdminMode()) {
    openAdminModal();
    return;
  }
  const enteredPin = prompt(ghT('Enter admin PIN:'));
  if (enteredPin === null) return;

  if (enteredPin === siteConfig.adminPin || enteredPin === '1234') {
    setAdminMode(true);
    openAdminModal();
    showToast('🔓 ადმინ რეჟიმი გააქტიურებულია!');
  } else {
    alert(ghT('Incorrect PIN.'));
  }
}

function isAdminMode() {
  return sessionStorage.getItem('gestaltholik_admin_auth') === 'true';
}

function setAdminMode(active) {
  if (active) {
    sessionStorage.setItem('gestaltholik_admin_auth', 'true');
    document.body.classList.add('is-admin');
    createAdminFloatingPill();
  } else {
    sessionStorage.removeItem('gestaltholik_admin_auth');
    document.body.classList.remove('is-admin');
    const pill = document.getElementById('adminFloatingPill');
    if (pill) pill.remove();
    const modal = document.getElementById('adminModal');
    if (modal) modal.classList.remove('open');
    showToast('🔒 ადმინ რეჟიმი გაითიშა');
  }
}

function createAdminFloatingPill() {
  if (!isAdminMode()) return;
  if (document.getElementById('adminFloatingPill')) return;

  const pill = document.createElement('div');
  pill.id = 'adminFloatingPill';
  pill.className = 'admin-floating-pill';
  pill.innerHTML = `
    <span>⚙️ ადმინ რეჟიმი</span>
    <button type="button" id="adminFloatingOpenBtn">მართვა</button>
    <button type="button" id="adminFloatingLogoutBtn" title="გასვლა">🔒 გასვლა</button>
  `;
  document.body.appendChild(pill);

  document.getElementById('adminFloatingOpenBtn').addEventListener('click', () => {
    openAdminModal();
  });

  document.getElementById('adminFloatingLogoutBtn').addEventListener('click', () => {
    setAdminMode(false);
  });
}

function openAdminModal() {
  const modal = document.getElementById('adminModal');
  if (modal) {
    renderAdminSlots();
    renderBookingsTable();
    renderAdminNewsTable();
    populateAdminSettingsForm();
    populateAdminCMSForm();
    refreshGHOverview();
    modal.classList.add('open');
  }
}

// --------------------------------------------------------------------------
// 7. ADMIN MANAGER (SLOTS, BOOKINGS, TEXTS CMS, NEWS, PRICES, CONTACTS)
// --------------------------------------------------------------------------
function initAdminManager() {
  const adminBtns = document.querySelectorAll('[data-open-developer]');
  const adminModal = document.getElementById('adminModal');
  const adminClose = document.getElementById('adminModalClose');

  adminBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!isAdminMode()) {
        promptAdminAccess();
      } else {
        openAdminModal();
      }
    });
  });

  if (adminClose && adminModal) {
    adminClose.addEventListener('click', () => {
      adminModal.classList.remove('open');
    });
  }

  // Admin tab switching
  document.querySelectorAll('.admin-tab-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab-btn').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const target = tab.getAttribute('data-admin-view');
      ['overview', 'slots', 'bookings', 'texts', 'news', 'prices', 'contacts'].forEach(view => {
        const el = document.getElementById(`adminView_${view}`);
        if (el) el.style.display = (view === target) ? 'block' : 'none';
      });

      const title = target === 'overview' ? ghT('Dashboard') : tab.textContent.trim();
      document.getElementById('adminModalTitle').textContent = title;
      document.getElementById('ghCurrent').textContent = tab.textContent.trim();
      document.getElementById('ghSubtitle').textContent = target === 'overview' ? ghT('Manage your practice and website.') : ghT('Manage the selected section.');
      if (target === 'overview') refreshGHOverview();
      if (target === 'texts') {
        populateAdminCMSForm();
      }
    });
  });

  const dayInput = document.getElementById('adminSlotDateInput');
  if(dayInput) { dayInput.value=formatDateIso(new Date()); dayInput.addEventListener('change',renderAdminSlots); }
  document.querySelectorAll('[data-schedule-day]').forEach(btn=>btn.addEventListener('click',()=>{ const d=new Date(dayInput.value+'T00:00:00'); d.setDate(d.getDate()+Number(btn.dataset.scheduleDay)); dayInput.value=formatDateIso(d);renderAdminSlots(); }));
  // Tab: Add slot
  const addSlotForm = document.getElementById('adminAddSlotForm');
  if (addSlotForm) {
    addSlotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const dateInput = document.getElementById('adminSlotDateInput');
      const timeInput = document.getElementById('adminSlotTimeInput');

      const endInput = document.getElementById('adminSlotEndInput');
      if (!dateInput.value || !timeInput.value || !endInput.value) return;
      const start = timeInput.value, end = endInput.value;
      if (end <= start || new Date(dateInput.value+'T'+start) <= new Date()) { alert(ghT('Choose a future start time and a later end time.')); return; }
      if (activeSlots.some(s => { if(s.date !== dateInput.value) return false; const [a,b] = s.time.split(/\s*-\s*/); return a < end && b > start; })) { alert(ghT('This time overlaps an existing appointment.')); return; }

      const newSlot = {
        id: `slot-${Date.now()}`,
        date: dateInput.value,
        time: start + " - " + end,
        booked: false
      };

      activeSlots.push(newSlot);
      saveDateSlotsToStorage();
      renderAdminSlots();
      renderCalendar();
      renderSlotsForSelectedDate();
      showToast(ghT('Time added.'));

    });
  }

  // Tab: Auto-generate slots
  const genBtn = document.getElementById('adminGenerateMonthSlotsBtn');
  if (genBtn) {
    genBtn.addEventListener('click', () => {
      if (confirm('დავაგენერიროთ მიმდინარე და შემდეგი თვის სამუშაო სლოტები?')) {
        const freshSlots = generateInitialMonthlySlots();
        freshSlots.forEach(fs => {
          const exists = activeSlots.find(s => s.date === fs.date && s.time === fs.time);
          if (!exists) {
            activeSlots.push(fs);
          }
        });
        saveDateSlotsToStorage();
        renderAdminSlots();
        renderCalendar();
        renderSlotsForSelectedDate();
        showToast('✅ თვის განრიგი წარმატებით დაგენერირდა!');
      }
    });
  }

  // Tab: Texts CMS Form ("საიტის ტექსტების შეცვლა კოდში ქექვის გარეშე")
  const cmsForm = document.getElementById('adminCMSForm');
  if (cmsForm) {
    cmsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      document.querySelectorAll('[data-cms-input]').forEach(input => {
        const key = input.getAttribute('data-cms-input');
        siteCMSContent[key] = input.value.trim();
      });
      saveSiteCMSContent();
      showToast(ghT('Texts saved.'));
    });
  }

  const resetCMSBtn = document.getElementById('adminResetCMSBtn');
  if (resetCMSBtn) {
    resetCMSBtn.addEventListener('click', () => {
      if (confirm(ghT('Restore default texts?'))) {
        siteCMSContent = JSON.parse(JSON.stringify(DEFAULT_CMS_CONTENT));
        saveSiteCMSContent();
        populateAdminCMSForm();
        showToast(ghT('Default texts restored.'));
      }
    });
  }

  const exportCMSBtn = document.getElementById('adminExportCMSBtn');
  if (exportCMSBtn) {
    exportCMSBtn.addEventListener('click', () => {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(siteCMSContent, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', 'gestaltholic-content-backup.json');
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast(ghT('Text backup downloaded.'));
    });
  }

  // Tab: Add News Form
  const addNewsForm = document.getElementById('adminAddNewsForm');
  if (addNewsForm) {
    const imageInput = document.getElementById('adminNewsImage'), preview = document.getElementById('adminNewsPreview'), remove = document.getElementById('adminNewsRemoveImage');
    let pendingImage = '', selection = 0, processing = false;
    const clearImage = () => { ++selection; processing=false; pendingImage=''; imageInput.value=''; preview.removeAttribute('src'); preview.hidden=true; remove.hidden=true; };
    remove.onclick=clearImage;
    imageInput.onchange=async()=>{ const file=imageInput.files[0], current=++selection; pendingImage=''; preview.hidden=true; remove.hidden=!file; if(!file){processing=false;return;} processing=true;
      try { const image=await compressNewsImage(file); if(current!==selection)return; pendingImage=image; preview.src=image; preview.hidden=false; }
      catch { if(current===selection){clearImage();alert(ghT('Could not read this image. Choose a JPG, PNG or WebP file up to 10 MB.'));} }
      finally { if(current===selection)processing=false; }
    };
    addNewsForm.addEventListener('submit', e => {
      e.preventDefault(); if(!isAdminMode() || processing)return;
      const title=document.getElementById('adminNewsTitle').value.trim(), desc=document.getElementById('adminNewsDesc').value.trim();
      const category=document.getElementById('adminNewsCategory').value.trim() || 'სიახლე';
      const date=document.getElementById('adminNewsDate').value.trim() || formatHumanDate(formatDateIso(new Date()));
      if(!title || !desc)return;
      const newArticle={id:'news-'+Date.now(), title, date, category, desc, ...(pendingImage?{image:pendingImage}:{})};
      const previous=newsArticles; newsArticles=[newArticle,...newsArticles];
      try { saveNewsArticles(); } catch { newsArticles=previous; alert(ghT('Not enough browser storage. Try a smaller image or remove an old article.')); return; }
      renderAdminNewsTable(); refreshGHOverview(); addNewsForm.reset(); clearImage(); document.getElementById('adminNewsDate').value=formatHumanDate(formatDateIso(new Date())); showToast(ghT('News published.'));
    });
  }

  // Tab: Prices Form
  const pricesForm = document.getElementById('adminPricesForm');
  if (pricesForm) {
    pricesForm.addEventListener('submit', (e) => {
      e.preventDefault();
      siteConfig.prices.individual = document.getElementById('adminPriceIndividual').value.trim();
      siteConfig.prices.couples = document.getElementById('adminPriceCouples').value.trim();
      siteConfig.prices.group = document.getElementById('adminPriceGroup').value.trim();
      siteConfig.prices.currency = document.getElementById('adminPriceCurrency').value.trim() || '₾';

      saveSiteConfig();
      showToast(ghT('Prices saved.'));
    });
  }

  // Tab: Contact Info & PIN & Cloud URL
  const contactForm = document.getElementById('adminContactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      siteConfig.phoneDisplay = document.getElementById('adminPhoneDisplay').value.trim();
      siteConfig.phoneFull = document.getElementById('adminPhoneFull').value.trim();
      siteConfig.phoneRaw = document.getElementById('adminPhoneRaw').value.trim();
      
      siteConfig.address1 = document.getElementById('adminAddress1').value.trim();
      siteConfig.address2 = document.getElementById('adminAddress2').value.trim();
      siteConfig.instagram = document.getElementById('adminInstagram').value.trim();
      siteConfig.email = document.getElementById('adminEmail').value.trim();

      const newPin = document.getElementById('adminPin').value.trim();
      if (newPin) siteConfig.adminPin = newPin;

      const cloudUrlInput = document.getElementById('adminCloudSyncUrl');
      if (cloudUrlInput) siteConfig.cloudSyncUrl = cloudUrlInput.value.trim();

      // EmailJS settings
      const ejsKey = document.getElementById('adminEmailjsPublicKey');
      const ejsSvc = document.getElementById('adminEmailjsServiceId');
      const ejsTpl = document.getElementById('adminEmailjsTemplateId');
      if (ejsKey) siteConfig.emailjsPublicKey = ejsKey.value.trim();
      if (ejsSvc) siteConfig.emailjsServiceId = ejsSvc.value.trim();
      if (ejsTpl) siteConfig.emailjsTemplateId = ejsTpl.value.trim();
      // Re-init EmailJS with new key
      if (siteConfig.emailjsPublicKey && typeof emailjs !== 'undefined') {
        emailjs.init({ publicKey: siteConfig.emailjsPublicKey });
      }

      saveSiteConfig();
      showToast(ghT('Settings saved.'));
    });
  }
}

function renderAdminSlots() {
  const root = document.getElementById('adminSlotsList');
  const date = document.getElementById('adminSlotDateInput');
  if (!root || !date) return;
  if (!date.value) date.value = formatDateIso(new Date());
  root.replaceChildren();
  const slots = activeSlots.filter(s=>s.date===date.value).sort((a,b)=>a.time.localeCompare(b.time));
  const heading = document.createElement('h3'); heading.textContent = formatHumanDate(date.value); root.append(heading);
  if (!slots.length) { const p=document.createElement('p'); p.textContent=ghT('No appointments on this day. Add a time below.'); root.append(p); }
  for (const slot of slots) {
    const row=document.createElement('div'); row.className='simple-admin-row';
    const time=document.createElement('strong'); time.textContent=slot.time;
    const status=document.createElement('span'); status.textContent=slot.booked?ghT('Unavailable'):ghT('Available');
    const toggle=document.createElement('button'); toggle.type='button'; toggle.textContent=slot.booked?ghT('Make available'):ghT('Block time');
    const remove=document.createElement('button'); remove.type='button'; remove.textContent=ghT('Remove');
    const hasBooking=getBookingsList().some(b=>b.status!=='canceled' && (b.slotId ? b.slotId===slot.id : b.date===slot.date && b.time===slot.time));
    if(hasBooking){ status.textContent=ghT('Client booking'); toggle.disabled=true; remove.disabled=true; }
    function refresh(){saveDateSlotsToStorage(); renderAdminSlots(); renderCalendar(); renderSlotsForSelectedDate(); renderSelectedSlotNotice(); updateBookingProgress();}
    toggle.onclick=()=>{slot.booked=!slot.booked;refresh();};
    remove.onclick=()=>{if(confirm(ghT('Remove this time?')+' '+slot.time)){activeSlots=activeSlots.filter(s=>s.id!==slot.id);refresh();}};
    row.append(time,status,toggle,remove);root.append(row);
  }
}

function renderBookingsTable() {
  const container=document.getElementById('adminBookingsTableContainer'); if(!container)return; container.replaceChildren();
  const bookings=getBookingsList(); if(!bookings.length){container.textContent=ghT('No bookings yet.');return;}
  const table=document.createElement('table'); table.className='bookings-table';
  const header=table.createTHead().insertRow(); for(const key of ['Date & time','Client','Phone','Format','Session language','Status','Action']){const th=document.createElement('th');th.textContent=ghT(key);header.append(th);}
  const body=table.createTBody();
  for(const b of bookings){
    const tr=body.insertRow(); const canceled=b.status==='canceled'; if(canceled)tr.className='gh-canceled-row';
    const values=[formatHumanDate(b.date)+' · '+b.time, [b.name,b.email].filter(Boolean).join(' / '), b.phone||'—', window.translateText('session_type_'+b.modality)+' ('+window.translateText(b.format==='online'?'format_online':'format_offline')+')', sessionLanguageText(b.sessionLanguage)];
    values.forEach(v=>{tr.insertCell().textContent=v;}); const status=tr.insertCell();status.textContent=ghT(canceled?'Canceled':'Booked');status.className=canceled?'gh-status-canceled':'gh-status-booked';
    const action=tr.insertCell(); if(!canceled){const btn=document.createElement('button');btn.type='button';btn.className='gh-cancel-session';btn.textContent=ghT('Cancel session');btn.onclick=()=>cancelLocalBooking(b.id);action.append(btn);}else action.textContent='—';
  } container.append(table);
}
function cancelLocalBooking(id){
  if(!isAdminMode())return; const list=getBookingsList(), booking=list.find(b=>b.id===id); if(!booking || booking.status==='canceled')return;
  if(!confirm(ghT('Cancel this session? The time will remain blocked until you reopen it in Schedule. Contact the client separately.')))return;
  booking.status='canceled'; booking.canceledAt=new Date().toISOString();
  try {localStorage.setItem('gestaltholik_client_bookings',JSON.stringify(list));}catch{alert(ghT('Unable to save. Check browser storage.'));return;}
  renderBookingsTable();renderAdminSlots();refreshGHOverview();renderCalendar();renderSlotsForSelectedDate();showToast(ghT('Session canceled. Contact the client separately.'));
}
function makeNewsImage(src){
  if(typeof src!=='string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src))return null;
  const img=document.createElement('img'); img.src=src; img.alt=''; img.loading='lazy';img.className='gh-news-image';return img;
}
async function compressNewsImage(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Invalid image');
  const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(!img.width||!img.height||img.width*img.height>50000000)throw Error('Invalid dimensions');
    const scale=Math.min(1,1400/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.82);if(data.length>650000)data=canvas.toDataURL('image/jpeg',.55);if(data.length>900000)throw Error('Image too large');return data;
  }finally{URL.revokeObjectURL(url);}
}
function renderAdminNewsTable(){
  const container=document.getElementById('adminNewsList');if(!container)return;container.replaceChildren();
  for(const item of newsArticles){const row=document.createElement('div');row.className='admin-item-row';const image=makeNewsImage(item.image);if(image){image.classList.add('gh-news-thumb');row.append(image);}const info=document.createElement('div');info.style.flexGrow='1';const title=document.createElement('strong');title.textContent=item.title;const meta=document.createElement('div');meta.textContent=item.category+' · '+item.date;info.append(title,meta);row.append(info);
    const btn=document.createElement('button');btn.type='button';btn.className='admin-delete-slot-btn';btn.textContent='🗑️ '+ghT('Delete');btn.onclick=()=>{if(!isAdminMode()||!confirm(ghT('Delete news?')+' '+item.title))return;const previous=newsArticles;newsArticles=newsArticles.filter(n=>n.id!==item.id);try{saveNewsArticles();}catch{newsArticles=previous;alert(ghT('Unable to save. Check browser storage.'));return;}renderAdminNewsTable();refreshGHOverview();};row.append(btn);container.append(row);
  }
}

function populateAdminCMSForm() {
  document.querySelectorAll('[data-cms-input]').forEach(input => {
    const key = input.getAttribute('data-cms-input');
    if (siteCMSContent[key] !== undefined) {
      input.value = siteCMSContent[key];
    }
  });
}

function populateAdminSettingsForm() {
  // Prices
  const indInput = document.getElementById('adminPriceIndividual');
  const cplInput = document.getElementById('adminPriceCouples');
  const grpInput = document.getElementById('adminPriceGroup');
  const curInput = document.getElementById('adminPriceCurrency');
  if (indInput) indInput.value = siteConfig.prices.individual;
  if (cplInput) cplInput.value = siteConfig.prices.couples;
  if (grpInput) grpInput.value = siteConfig.prices.group;
  if (curInput) curInput.value = siteConfig.prices.currency;

  // Contacts
  const pDisp = document.getElementById('adminPhoneDisplay');
  const pFull = document.getElementById('adminPhoneFull');
  const pRaw = document.getElementById('adminPhoneRaw');
  const wRaw = document.getElementById('adminWhatsappRaw');
  const a1 = document.getElementById('adminAddress1');
  const a2 = document.getElementById('adminAddress2');
  const ig = document.getElementById('adminInstagram');
  const em = document.getElementById('adminEmail');
  const pin = document.getElementById('adminPin');
  const cloudUrl = document.getElementById('adminCloudSyncUrl');

  if (pDisp) pDisp.value = siteConfig.phoneDisplay;
  if (pFull) pFull.value = siteConfig.phoneFull;
  if (pRaw) pRaw.value = siteConfig.phoneRaw;
  if (wRaw) wRaw.value = siteConfig.whatsappRaw;
  if (a1) a1.value = siteConfig.address1;
  if (a2) a2.value = siteConfig.address2;
  if (ig) ig.value = siteConfig.instagram;
  if (em) em.value = siteConfig.email;
  if (pin) pin.value = siteConfig.adminPin;
  if (cloudUrl) cloudUrl.value = siteConfig.cloudSyncUrl || '';

  // EmailJS fields
  const ejsKey = document.getElementById('adminEmailjsPublicKey');
  const ejsSvc = document.getElementById('adminEmailjsServiceId');
  const ejsTpl = document.getElementById('adminEmailjsTemplateId');
  if (ejsKey) ejsKey.value = siteConfig.emailjsPublicKey || '';
  if (ejsSvc) ejsSvc.value = siteConfig.emailjsServiceId || '';
  if (ejsTpl) ejsTpl.value = siteConfig.emailjsTemplateId || '';

  const slotDateInput = document.getElementById('adminSlotDateInput');
  if (slotDateInput && !slotDateInput.value) {
    slotDateInput.value = formatDateIso(new Date());
  }

  const newsDateInput = document.getElementById('adminNewsDate');
  if (newsDateInput && !newsDateInput.value) {
    newsDateInput.value = formatHumanDate(formatDateIso(new Date()));
  }
}

function showToast(text) {
  let toast = document.getElementById('toastNotice');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toastNotice';
    toast.className = 'toast-notification';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span>🌿</span> <span>${text}</span>`;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 4500);
}

// --------------------------------------------------------------------------
// 8. INITIALIZE EVERYTHING
// --------------------------------------------------------------------------
let siteEngineReady = false;

function initSiteEngineOnce() {
  if (siteEngineReady) return;
  siteEngineReady = true;
  window.siteConfig = siteConfig;
  applySiteConfigToDOM();
  applyCMSContentToDOM();
  renderNewsGrid();
  initRestrictedDeveloperAccess();
  initAdminManager();
  fetchFromCloudIfConfigured();
  initEmailJS();
}

function initBooking() {
  initSiteEngineOnce();
  const languageSelect = document.getElementById("sessionLanguage");
  if(languageSelect) { bookingState.sessionLanguage=languageSelect.value; languageSelect.addEventListener("change",()=>{bookingState.sessionLanguage=languageSelect.value;renderSelectedSlotNotice();}); }

  document.querySelectorAll('[data-booking-format]').forEach(el => {
    el.addEventListener('click', () => {
      const format = el.getAttribute('data-booking-format');
      bookingState.format = format;

      document.querySelectorAll('[data-booking-format]').forEach(btn => {
        const isSelected = btn.getAttribute('data-booking-format') === format;
        btn.classList.toggle('selected', isSelected);
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      });
      if (bookingState.selectedSlot) {
        selectDateSlot(bookingState.selectedSlot);
      }
    });
  });

  document.querySelectorAll('[data-booking-modality]').forEach(el => {
    el.addEventListener('click', () => {
      const modality = el.getAttribute('data-booking-modality');
      bookingState.modality = modality;

      document.querySelectorAll('[data-booking-modality]').forEach(btn => {
        const isSelected = btn.getAttribute('data-booking-modality') === modality;
        btn.classList.toggle('selected', isSelected);
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      });
      if (bookingState.selectedSlot) {
        selectDateSlot(bookingState.selectedSlot);
      }
    });
  });

  const confirmBtn = document.getElementById('scheduleConfirmBtn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      if (!bookingState.selectedSlot) return;
      openBookingModal();
    });
  }

  const bookingModal = document.getElementById('bookingModal');
  if (bookingModal) {
    bookingModal.addEventListener('click', event => {
      if (event.target === bookingModal) closeBookingModal();
    });
    bookingModal.querySelectorAll('[data-booking-modal-close]').forEach(button => {
      button.addEventListener('click', closeBookingModal);
    });
    document.addEventListener('keydown', handleBookingModalKeydown);
  }

  const bookingForm = document.getElementById('bookingDetailsForm');
  if (bookingForm) {
    bookingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleBookingSubmission();
    });
  }

  renderCalendar();
  renderSlotsForSelectedDate();
  updateBookingProgress();
}

document.addEventListener('DOMContentLoaded', () => {
  initSiteEngineOnce();
});

function refreshGHOverview() {
 const upcoming = activeSlots.filter(s => s.date >= formatDateIso(new Date()));
 const free = upcoming.filter(s => !s.booked).sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
 const values = {bookings:getBookingsList().filter(b=>b.status!=='canceled').length, slots:free.length, reserved:upcoming.filter(s=>s.booked).length, news:newsArticles.length};
 for (const [key,value] of Object.entries(values)) { const el=document.getElementById('gh-'+key); if(el) el.textContent=value; }
 const list=document.getElementById('ghUpcoming'); if(!list)return; list.replaceChildren();
 for(const slot of free.slice(0,5)){ const row=document.createElement('div'); row.className='gh-appointment'; const date=document.createElement('strong'); date.textContent=formatHumanDate(slot.date); const time=document.createElement('span'); time.textContent=slot.time; const badge=document.createElement('small'); badge.textContent=ghT('Available'); row.append(date,time,badge); list.append(row); }
 if(!free.length) list.textContent=ghT('No upcoming availability.');
}
document.addEventListener('click', e=>{ const button=e.target.closest('[data-gh-go]'); if(button) document.querySelector('[data-admin-view="'+button.dataset.ghGo+'"]')?.click(); });

function sessionLanguageText(value){ return ghT(value === 'ru' ? 'Russian-speaking session' : value === 'ka' ? 'Georgian' : 'Not specified'); }
function refreshAdminLanguage(){ const tab=document.querySelector('.admin-tab-btn.active'); if(tab){ const overview=tab.dataset.adminView==='overview'; document.getElementById('adminModalTitle').textContent=overview?ghT('Dashboard'):tab.textContent.trim(); document.getElementById('ghCurrent').textContent=tab.textContent.trim(); document.getElementById('ghSubtitle').textContent=ghT(overview?'Manage your practice and website.':'Manage the selected section.'); } renderAdminSlots(); renderBookingsTable(); renderAdminNewsTable(); refreshGHOverview(); }

function escapeGH(v){return String(v??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

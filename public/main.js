/* ==========================================================================
   GESTHALTHOLIK - MAIN SITE CONTROLLER
   Shared across all pages: Home, Services, Booking, Community
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize language
  initLanguage();

  // 2. Initialize navigation (desktop + mobile drawer + active tab highlighting)
  initNavigation();

  // 3. Initialize booking system if schedule element is present
  if (typeof initBooking === 'function') {
    initBooking();
  }

  // 4. Initialize page-specific features
  initCommunityFeatures();
  initFAQ();
  initSoundToggle();
});

/* ==========================================================================
   NAVIGATION & ACTIVE PAGE HIGHLIGHTING
   ========================================================================== */
function initNavigation() {
  const nav = document.querySelector('.site-nav');
  const toggleBtn = document.getElementById('mobileNavToggleBtn');
  const navLinks = document.getElementById('siteNavLinks');
  const backdrop = document.getElementById('mobileNavBackdrop');
  const drawerCloseBtn = document.getElementById('mobileDrawerCloseBtn');
  const floatingBar = document.querySelector('.floating-book-bar');

  // Highlight current active page based on pathname
  const currentPath = window.location.pathname.toLowerCase();
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href) {
      const lowerHref = href.toLowerCase();
      if (currentPath.endsWith(lowerHref) || (lowerHref === 'index.html' && (currentPath === '/' || currentPath.endsWith('/')))) {
        link.classList.add('active');
      }
    }
  });

  function openMobileNav() {
    if (navLinks) navLinks.classList.add('mobile-open');
    if (toggleBtn) { toggleBtn.classList.add('open'); toggleBtn.setAttribute('aria-expanded','true'); }
    if (backdrop) backdrop.classList.add('active');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (floatingBar) floatingBar.style.display = 'none';
  }

  function closeMobileNav() {
    if (navLinks) navLinks.classList.remove('mobile-open');
    if (toggleBtn) { toggleBtn.classList.remove('open'); toggleBtn.setAttribute('aria-expanded','false'); }
    if (backdrop) backdrop.classList.remove('active');
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks && navLinks.classList.contains('mobile-open');
      if (isOpen) {
        closeMobileNav();
      } else {
        openMobileNav();
      }
    });
  }

  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMobileNav();
    });
  }

  // Also catch any click on .mobile-drawer-close-btn
  document.querySelectorAll('.mobile-drawer-close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMobileNav();
    });
  });

  if (backdrop) {
    backdrop.addEventListener('click', closeMobileNav);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinks && navLinks.classList.contains('mobile-open')) {
      closeMobileNav();
    }
  });

  // Sticky nav shadow and mobile floating book bar on scroll
  window.addEventListener('scroll', () => {
    if (window.scrollY > 25) {
      if (nav) nav.style.boxShadow = '0 6px 20px rgba(52, 38, 33, 0.08)';
    } else {
      if (nav) nav.style.boxShadow = 'none';
    }

    if (floatingBar) {
      const isDrawerOpen = navLinks && navLinks.classList.contains('mobile-open');
      if (window.scrollY > 260 && window.innerWidth <= 768 && !isDrawerOpen) {
        floatingBar.style.display = 'flex';
      } else {
        floatingBar.style.display = 'none';
      }
    }
  });

  // Language buttons
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      if (typeof setLanguage === 'function') setLanguage(lang);
    });
  });

  // Close the mobile drawer when a link inside it is tapped
  document.querySelectorAll('#siteNavLinks a').forEach(a => {
    a.addEventListener('click', closeMobileNav);
  });
}

/* ==========================================================================
   COMMUNITY (kept as a safe no-op: community.html redirects to index.html)
   ========================================================================== */
function initCommunityFeatures() {}

/* ==========================================================================
   THERAPY QUIZ (services.html)
   ========================================================================== */
function initFAQ() {
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-question');
    if (!q) return;
    q.addEventListener('click', () => item.classList.toggle('open'));
  });
}

/* ==========================================================================
   SOUND TOGGLE (soothing chime; playCalmChime lives in booking.js)
   ========================================================================== */
function initSoundToggle() {
  const btn = document.getElementById('soundToggleBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (typeof playCalmChime === 'function') playCalmChime();
  });
}

/* ==========================================================================
   WHATSAPP BUTTONS (numbers/links are kept in sync by applySiteConfigToDOM)
   ========================================================================== */

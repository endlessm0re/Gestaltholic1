// Public preferences only. Language links work even with storage disabled.
(() => {
  const url = new URL(location.href);
  const lang = document.documentElement.lang;
  try {
    const saved = localStorage.getItem('gestaltholik_lang');
    if (!url.searchParams.has('lang') && ['en','ru','ka'].includes(saved) && saved !== lang) {
      url.searchParams.set('lang', saved);
      location.replace(url.href);
      return;
    }
    localStorage.setItem('gestaltholik_lang', lang);
    localStorage.setItem('gest_auth_lang', lang);
  } catch { /* Server-selected language remains available. */ }
  document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const update = () => document.querySelectorAll('.practice-footer a[href^="/"]').forEach(link => {
      const target = new URL(link.href);
      target.searchParams.set('theme', root.dataset.theme);
      link.href = target.href;
    });
    update();
    new MutationObserver(update).observe(root, {attributes:true, attributeFilter:['data-theme']});
  });
})();

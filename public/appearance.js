// Runs in the head before paint, without waiting for the account or booking API.
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'gestaltholic.appearance';
  const preferred = window.matchMedia('(prefers-color-scheme: dark)');
  const labels = {
    ka: ['მუქი რეჟიმი', 'მუქი რეჟიმის ჩართვა', 'ღია რეჟიმის ჩართვა'],
    en: ['Dark mode', 'Switch to dark mode', 'Switch to light mode'],
    ru: ['Тёмная тема', 'Включить тёмную тему', 'Включить светлую тему']
  };
  let choice;
  let control;
  function readPreference() {
    try { choice = localStorage.getItem(key); } catch { /* System theme still works. */ }
    apply();
  }
  function apply() {
    const mode = choice === 'dark' || choice === 'light' ? choice : preferred.matches ? 'dark' : 'light';
    if (root.dataset.theme !== mode) root.dataset.theme = mode;
    if (!control) return;
    const words = labels[root.lang] || labels.en;
    control.title = words[mode === 'dark' ? 2 : 1];
    control.setAttribute('aria-label', words[0]);
    control.setAttribute('aria-pressed', String(mode === 'dark'));
    document.querySelectorAll('#productionTerms a').forEach(link => {
      const url = new URL(link.href);
      url.searchParams.set('theme', mode);
      link.href = url.href;
    });
  }
  readPreference();
  preferred.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) readPreference();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) readPreference(); });
  document.addEventListener('DOMContentLoaded', () => {
    control = document.querySelector('.theme-switch');
    if (!control) return;
    apply();
    control.hidden = false;
    control.addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice); } catch { /* Session-only if storage is denied. */ }
      apply();
    });
    new MutationObserver(apply).observe(root, {attributes: true, attributeFilter: ['lang']});
  }, {once: true});
})();

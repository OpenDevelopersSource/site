/* ==========================================================================
   ODS — theme switch
   Loaded in <head> of every page, without defer, so the theme is set before
   first paint (no flash of the wrong theme).
   Order of preference: saved choice → system preference → dark.
   ========================================================================== */

(function () {
  var STORAGE_KEY = 'ods-theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: light)');

  function saved() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (e) {
      return null; /* private mode / storage blocked */
    }
  }

  function store(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* storage blocked: the theme simply will not persist */
    }
  }

  function systemTheme() {
    return media.matches ? 'light' : 'dark';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);

    var button = document.querySelector('.theme-toggle');
    if (!button) return;

    var isDark = theme === 'dark';
    var next = isDark ? 'light' : 'dark';

    /* stable name + pressed state: it is the "dark mode" toggle */
    button.setAttribute('aria-label', 'Dark mode');
    button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    button.setAttribute('title', 'Switch to ' + next + ' mode');
  }

  /* 1. theme before first paint */
  apply(saved() || systemTheme());

  /* 2. follow the system, but only until the visitor picks by hand */
  function onSystemChange() {
    if (!saved()) apply(systemTheme());
  }

  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onSystemChange);
  } else if (typeof media.addListener === 'function') {
    media.addListener(onSystemChange);
  }

  /* 3. the switch itself, placed in the header nav of every page */
  function buildToggle() {
    if (document.querySelector('.theme-toggle')) return;

    var nav = document.querySelector('header nav') || document.querySelector('header .container');
    if (!nav) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.innerHTML =
      '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"></path>' +
      '</svg>' +
      '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"></path>' +
      '</svg>';

    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      store(next);
      apply(next);
    });

    nav.appendChild(button);
    apply(root.getAttribute('data-theme') || systemTheme());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildToggle);
  } else {
    buildToggle();
  }
})();

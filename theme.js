/* ==========================================================================
   ODS — shared behaviour
   Loaded in <head> of every page, without defer, so the theme is set before
   first paint (no flash of the wrong theme).
   Theme order of preference: saved choice → system preference → dark.
   Also handles: mobile nav toggle, scroll-reveal animation, the header
   glass state on scroll, and the soft pointer light / card spotlight.
   ========================================================================== */

(function () {
  var STORAGE_KEY = 'ods-theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: light)');

  /* lets CSS hide reveal elements only when scripts run */
  root.classList.add('has-js');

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

  /* 3. the switch itself, placed in the header of every page */
  function buildToggle() {
    if (document.querySelector('.theme-toggle')) return;

    var actions = document.querySelector('header .header-actions');
    var nav = document.querySelector('header nav') || document.querySelector('header .container');
    var target = actions || nav;
    if (!target) return;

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

    if (actions) {
      var navToggle = actions.querySelector('.nav-toggle');
      if (navToggle) {
        actions.insertBefore(button, navToggle);
      } else {
        actions.appendChild(button);
      }
    } else {
      target.appendChild(button);
    }
    apply(root.getAttribute('data-theme') || systemTheme());
  }

  /* 4. mobile navigation */
  function setupNav() {
    var header = document.querySelector('header');
    var toggle = document.querySelector('.nav-toggle');
    if (!header || !toggle) return;

    var nav = header.querySelector('nav');

    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    toggle.addEventListener('click', function () {
      setOpen(!header.classList.contains('nav-open'));
    });

    if (nav) {
      nav.addEventListener('click', function (event) {
        if (event.target.closest('a')) setOpen(false);
      });
    }

    document.addEventListener('click', function (event) {
      if (header.classList.contains('nav-open') && !header.contains(event.target)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setOpen(false);
    });

    var wide = window.matchMedia('(min-width: 861px)');
    var onWide = function () {
      if (wide.matches) setOpen(false);
    };
    if (typeof wide.addEventListener === 'function') {
      wide.addEventListener('change', onWide);
    } else if (typeof wide.addListener === 'function') {
      wide.addListener(onWide);
    }
  }

  /* 5. scroll reveal, with a small stagger for groups */
  function setupReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    Array.prototype.forEach.call(items, function (item) {
      if (item.style.getPropertyValue('--reveal-delay')) return;
      var parent = item.parentElement;
      if (!parent) return;
      var group = parent.querySelectorAll('.reveal');
      var siblings = [];
      Array.prototype.forEach.call(group, function (node) {
        if (node.parentElement === parent) siblings.push(node);
      });
      if (siblings.length < 2) return;
      var index = siblings.indexOf(item);
      item.style.setProperty('--reveal-delay', Math.min(index, 6) * 75 + 'ms');
    });

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver !== 'function') {
      Array.prototype.forEach.call(items, function (item) {
        item.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -48px 0px' }
    );

    Array.prototype.forEach.call(items, function (item) {
      observer.observe(item);
    });
  }

  /* 5b. soft light that follows the pointer, and a spotlight on cards */
  function setupLighting() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduce || !fine) return;

    var light = document.createElement('div');
    light.className = 'pointer-light';
    light.setAttribute('aria-hidden', 'true');
    document.body.appendChild(light);

    var tx = 0, ty = 0, cx = 0, cy = 0;
    var shown = false, frame = 0;
    var card = null;
    var heroTerminals = document.querySelectorAll('.hero-terminal');

    function tick() {
      frame = 0;
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      light.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      if (Math.abs(tx - cx) > 0.6 || Math.abs(ty - cy) > 0.6) {
        frame = window.requestAnimationFrame(tick);
      }
    }

    function onMove(event) {
      tx = event.clientX;
      ty = event.clientY;
      if (!shown) {
        shown = true;
        cx = tx;
        cy = ty;
        light.style.opacity = '1';
      }
      if (!frame) frame = window.requestAnimationFrame(tick);

      /* spotlight inside the hovered card */
      var target = event.target && event.target.closest
        ? event.target.closest('.card, .path-card, .status-card, .package-row, .user-info')
        : null;
      if (target !== card) {
        if (card) {
          card.style.removeProperty('--mx');
          card.style.removeProperty('--my');
        }
        card = target;
      }
      if (card) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (event.clientX - rect.left).toFixed(0) + 'px');
        card.style.setProperty('--my', (event.clientY - rect.top).toFixed(0) + 'px');
      }

      /* gentle parallax on the hero terminal */
      var vw = window.innerWidth || 1;
      var vh = window.innerHeight || 1;
      var px = ((tx / vw) - 0.5) * 16;
      var py = ((ty / vh) - 0.5) * 12;
      Array.prototype.forEach.call(heroTerminals, function (el) {
        el.style.setProperty('--parallax-x', px.toFixed(1) + 'px');
        el.style.setProperty('--parallax-y', py.toFixed(1) + 'px');
      });
    }

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', function () {
      light.style.opacity = '0';
    });
  }

  /* 6. the glass header deepens a little once the page moves */
  function setupHeaderScroll() {
    var header = document.querySelector('header');
    if (!header) return;

    var ticking = false;

    function update() {
      ticking = false;
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function init() {
    buildToggle();
    setupNav();
    setupReveal();
    setupHeaderScroll();
    setupLighting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

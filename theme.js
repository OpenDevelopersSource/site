/* ==========================================================================
   ODS — shared behaviour
   Loaded in <head> of every page, without defer, so the theme is set before
   first paint (no flash of the wrong theme).
   Theme order of preference: saved choice → system preference → dark.
   Also handles: mobile nav toggle, scroll-reveal animation, the header
   glass state on scroll and the decorative glass cube behind the page.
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

  /* 5. scroll reveal */
  function setupReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;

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
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    Array.prototype.forEach.call(items, function (item) {
      observer.observe(item);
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

  /* 7. decorative glass cube behind the page, seen through the glass panels */
  function setupCube() {
    if (document.querySelector('.cube-layer')) return;

    var layer = document.createElement('div');
    layer.className = 'cube-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML =
      '<div class="cube-showcase">' +
        '<div class="cube-scene">' +
          '<div class="cube">' +
            '<div class="cube-face cube-face--front"></div>' +
            '<div class="cube-face cube-face--right"></div>' +
            '<div class="cube-face cube-face--back"></div>' +
            '<div class="cube-face cube-face--left"></div>' +
            '<div class="cube-face cube-face--top"></div>' +
            '<div class="cube-face cube-face--bottom"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(layer);

    var cube = layer.querySelector('.cube');
    var BASE_X = -18;
    var BASE_Y = -32;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduce || typeof window.requestAnimationFrame !== 'function') {
      cube.style.transform = 'rotateX(' + BASE_X + 'deg) rotateY(' + BASE_Y + 'deg)';
      return;
    }

    /* lighter motion on phones: slower turn and 30 frames per second */
    var small = window.matchMedia('(max-width: 640px)').matches;
    var minStep = small ? 33 : 0;
    var speed = small ? 7 : 12;

    var pointerX = 0;
    var pointerY = 0;
    var smoothX = 0;
    var smoothY = 0;
    var spin = BASE_Y;
    var last = 0;
    var lastPaint = 0;

    window.addEventListener(
      'pointermove',
      function (event) {
        var w = window.innerWidth || 1;
        var h = window.innerHeight || 1;
        pointerX = Math.max(-1, Math.min(1, (event.clientX / w) * 2 - 1));
        pointerY = Math.max(-1, Math.min(1, (event.clientY / h) * 2 - 1));
      },
      { passive: true }
    );

    var frame = function (now) {
      window.requestAnimationFrame(frame);
      if (document.hidden) {
        last = 0;
        return;
      }
      if (minStep && now - lastPaint < minStep) return;
      if (!last) last = now;

      var dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      lastPaint = now;

      spin = (spin + speed * dt) % 360;

      /* frame-rate independent easing toward the pointer */
      var ease = 1 - Math.pow(0.0015, dt);
      smoothX += (pointerX - smoothX) * ease;
      smoothY += (pointerY - smoothY) * ease;

      var rx = BASE_X - smoothY * 9;
      var ry = spin + smoothX * 12;
      cube.style.transform =
        'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
    };

    window.requestAnimationFrame(frame);
  }

  function init() {
    buildToggle();
    setupNav();
    setupReveal();
    setupHeaderScroll();
    setupCube();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

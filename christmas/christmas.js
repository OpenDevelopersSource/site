/* ==========================================================================
   ODS — Christmas theme (optional, removable)
   Adds the "christmas-mode" class to <html> and draws soft falling snow.
   --------------------------------------------------------------------------
   TO DISABLE: set CHRISTMAS_ENABLED to false below.
   (فقط مقدار زیر را false کنید تا برف و تم کریسمس خاموش شود.)
   TO REMOVE COMPLETELY: delete the christmas/ folder and remove the two lines
   that load christmas.css and christmas.js from each page.
   (برای حذف کامل، پوشه christmas و دو خط لینک در صفحه‌ها را حذف کنید.)
   ========================================================================== */

(function () {
  'use strict';

  /* SWITCH — true = on, false = off */
  var CHRISTMAS_ENABLED = true;

  var root = document.documentElement;

  if (!CHRISTMAS_ENABLED) {
    root.classList.remove('christmas-mode');
    return;
  }

  root.classList.add('christmas-mode');

  /* snow off for visitors who ask for less motion */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;

  function startSnow() {
    if (document.querySelector('.snow-canvas')) return;

    var canvas = document.createElement('canvas');
    canvas.className = 'snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    var width = 0;
    var height = 0;
    var dpr = 1;
    var flakes = [];
    var flakeColor = 'rgba(255,255,255,0.9)';
    var frame = 0;
    var last = 0;
    var running = false;

    function readColor() {
      var value = getComputedStyle(root).getPropertyValue('--snow-flake');
      flakeColor = value && value.trim() ? value.trim() : 'rgba(255,255,255,0.9)';
    }

    function makeFlake(randomY) {
      var depth = Math.random(); /* 0 = far, 1 = near */
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -8,
        r: 0.7 + depth * 2.2,
        speed: 14 + depth * 34,
        drift: 10 + depth * 18,
        phase: Math.random() * Math.PI * 2,
        sway: 0.4 + Math.random() * 0.7,
        alpha: 0.35 + depth * 0.5
      };
    }

    function resize() {
      width = window.innerWidth || 1;
      height = window.innerHeight || 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      readColor();

      /* cap the count so cheap devices stay smooth */
      var count = Math.round(Math.min(140, Math.max(48, width / 11)));
      if (flakes.length > count) {
        flakes.length = count;
      } else {
        while (flakes.length < count) flakes.push(makeFlake(true));
      }
    }

    function draw(now) {
      if (!running) return;
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, width, height);

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt * f.sway;

        var x = f.x + Math.sin(f.phase) * f.drift;
        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }

        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = flakeColor;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      frame = window.requestAnimationFrame(draw);
    }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      frame = window.requestAnimationFrame(draw);
    }

    function stop() {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }

    resize();
    start();

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    }, { passive: true });

    /* stop drawing while the tab is hidden */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });

    /* follow light/dark switches for the flake colour */
    if (typeof MutationObserver === 'function') {
      new MutationObserver(readColor).observe(root, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }

    if (typeof reduce.addEventListener === 'function') {
      reduce.addEventListener('change', function () {
        if (reduce.matches) {
          stop();
          canvas.remove();
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startSnow);
  } else {
    startSnow();
  }
})();

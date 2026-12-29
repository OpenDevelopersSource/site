/* ==========================================================================
   ODS — Christmas theme (optional, removable)
   Adds the "christmas-mode" class to <html>, draws soft layered snow, and
   adds a snowflake toggle button to the header nav (inside the mobile menu
   on phones). The choice is saved in localStorage ("ods-christmas-enabled").
   --------------------------------------------------------------------------
   MASTER SWITCH: set CHRISTMAS_ENABLED to false below to disable everything,
   including the button. (فقط مقدار زیر را false کنید.)
   The visitor can still turn the theme on/off with the snowflake button.
   TO REMOVE COMPLETELY: delete the christmas/ folder and remove the two lines
   that load christmas.css and christmas.js from each page.
   (برای حذف کامل، پوشه christmas و دو خط لینک در صفحه‌ها را حذف کنید.)
   ========================================================================== */

(function () {
  'use strict';

  /* MASTER SWITCH — true = on, false = off (nothing is added when false) */
  var CHRISTMAS_ENABLED = true;

  var STORAGE_KEY = 'ods-christmas-enabled';
  var root = document.documentElement;

  if (!CHRISTMAS_ENABLED) {
    root.classList.remove('christmas-mode');
    return;
  }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* saved choice: only the explicit string "false" means off */
  function readChoice() {
    try {
      return localStorage.getItem(STORAGE_KEY) !== 'false';
    } catch (e) {
      return true;
    }
  }

  function saveChoice(on) {
    try {
      localStorage.setItem(STORAGE_KEY, on ? 'true' : 'false');
    } catch (e) {
      /* storage blocked: choice simply will not persist */
    }
  }

  var enabled = readChoice();

  /* apply the class as early as possible (less flash of the plain theme) */
  root.classList.toggle('christmas-mode', enabled);

  /* --------------------------------------------------------------- snow -- */

  var snow = (function () {
    var canvas = null;
    var ctx = null;
    var width = 0;
    var height = 0;
    var dpr = 1;
    var flakes = [];
    var sprites = null;
    var snowRgb = '255, 255, 255';
    var frame = 0;
    var last = 0;
    var running = false;
    var time = 0;
    var resizeTimer = 0;
    var listenersReady = false;

    function rgba(alpha) {
      return 'rgba(' + snowRgb + ', ' + alpha + ')';
    }

    /* three cached flake sprites: far (crisp dot), mid (soft dot),
       near (blurry six-arm crystal). Rebuilt when the theme colour changes. */
    function buildSprites() {
      var far = document.createElement('canvas');
      var mid = document.createElement('canvas');
      var near = document.createElement('canvas');
      far.width = far.height = 32;
      mid.width = mid.height = 48;
      near.width = near.height = 96;

      var c = far.getContext('2d');
      var g = c.createRadialGradient(16, 16, 0, 16, 16, 15);
      g.addColorStop(0, rgba(1));
      g.addColorStop(0.32, rgba(0.9));
      g.addColorStop(0.68, rgba(0.32));
      g.addColorStop(1, rgba(0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(16, 16, 15, 0, Math.PI * 2);
      c.fill();

      c = mid.getContext('2d');
      g = c.createRadialGradient(24, 24, 0, 24, 24, 23);
      g.addColorStop(0, rgba(0.95));
      g.addColorStop(0.28, rgba(0.78));
      g.addColorStop(0.6, rgba(0.28));
      g.addColorStop(1, rgba(0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(24, 24, 23, 0, Math.PI * 2);
      c.fill();

      /* near flake: soft glow + faint six-arm crystal with blur */
      c = near.getContext('2d');
      g = c.createRadialGradient(48, 48, 0, 48, 48, 46);
      g.addColorStop(0, rgba(0.5));
      g.addColorStop(0.4, rgba(0.24));
      g.addColorStop(0.75, rgba(0.07));
      g.addColorStop(1, rgba(0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(48, 48, 46, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = rgba(0.72);
      c.shadowColor = rgba(0.85);
      c.shadowBlur = 5;
      c.lineWidth = 2;
      c.lineCap = 'round';
      for (var i = 0; i < 6; i++) {
        var a = (Math.PI / 3) * i;
        c.beginPath();
        c.moveTo(48, 48);
        c.lineTo(48 + Math.cos(a) * 30, 48 + Math.sin(a) * 30);
        c.stroke();

        var bx = 48 + Math.cos(a) * 16;
        var by = 48 + Math.sin(a) * 16;
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(bx + Math.cos(a + 0.7) * 7, by + Math.sin(a + 0.7) * 7);
        c.moveTo(bx, by);
        c.lineTo(bx + Math.cos(a - 0.7) * 7, by + Math.sin(a - 0.7) * 7);
        c.stroke();
      }
      c.shadowBlur = 0;

      sprites = { far: far, mid: mid, near: near };
    }

    function readColor() {
      var value = getComputedStyle(root).getPropertyValue('--snow-rgb');
      value = value && value.trim() ? value.trim() : '255, 255, 255';
      if (!sprites || value !== snowRgb) {
        snowRgb = value;
        buildSprites();
      }
    }

    function makeFlake(anywhere) {
      var depth = Math.random(); /* 0 = far, 1 = near */
      var near = depth > 0.78;
      var midBand = depth > 0.42;
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -12 - Math.random() * 24,
        r: near ? 2.2 + Math.random() * 1.9 : (midBand ? 1.1 + Math.random() * 1.15 : 0.55 + Math.random() * 0.6),
        depth: depth,
        speed: 12 + depth * depth * 62 + Math.random() * 8,
        drift: 8 + depth * 26 + Math.random() * 9,
        phase: Math.random() * Math.PI * 2,
        sway: 0.35 + Math.random() * 0.85,
        alpha: near ? 0.48 + Math.random() * 0.26 : (midBand ? 0.44 + Math.random() * 0.26 : 0.28 + Math.random() * 0.24),
        kind: near ? 2 : (midBand ? 1 : 0),
        rot: near ? Math.random() * Math.PI * 2 : 0,
        rotSpeed: near ? (Math.random() - 0.5) * 1.1 : 0,
        fadePhase: Math.random() * Math.PI * 2,
        fadeSpeed: 0.3 + Math.random() * 0.65,
        fadeDepth: 0.1 + Math.random() * 0.42
      };
    }

    function targetCount() {
      /* scale with viewport area, with a calm upper cap */
      return Math.round(Math.min(150, Math.max(38, (width * height) / 12500)));
    }

    function resize() {
      width = window.innerWidth || 1;
      height = window.innerHeight || 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      readColor();

      var count = targetCount();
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
      time += dt;

      ctx.clearRect(0, 0, width, height);

      /* slow shared wind so the whole snowfall sways together */
      var wind = Math.sin(time * 0.23) * 14 + Math.sin(time * 0.11 + 1.7) * 9;

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.speed * dt;
        f.phase += f.sway * dt;
        if (f.kind === 2) f.rot += f.rotSpeed * dt;

        var x = f.x + Math.sin(f.phase) * f.drift + wind * (0.4 + f.depth * 0.6);
        var margin = f.r * 4 + 16;

        /* soft horizontal wrap so wind never piles flakes on one edge */
        if (x < -margin) {
          x += width + margin * 2;
          f.x += width + margin * 2;
        } else if (x > width + margin) {
          x -= width + margin * 2;
          f.x -= width + margin * 2;
        }

        if (f.y > height + margin) {
          f = makeFlake(false);
          f.x = Math.random() * width;
          flakes[i] = f;
          x = f.x + Math.sin(f.phase) * f.drift + wind * (0.4 + f.depth * 0.6);
        }

        /* slow fade in and out, stronger on a few flakes */
        var fade = 1 - f.fadeDepth * (0.5 + 0.5 * Math.sin(time * f.fadeSpeed + f.fadePhase));
        var sprite = f.kind === 0 ? sprites.far : (f.kind === 1 ? sprites.mid : sprites.near);
        var size = f.r * (f.kind === 0 ? 2.9 : (f.kind === 1 ? 2.6 : 3.6));

        ctx.globalAlpha = Math.max(0, Math.min(1, f.alpha * fade));

        if (f.kind === 2) {
          ctx.save();
          ctx.translate(x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          ctx.drawImage(sprite, x - size / 2, f.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;

      frame = window.requestAnimationFrame(draw);
    }

    function start() {
      if (running || reduce.matches) return;
      if (!document.body) return;

      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'snow-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(canvas);
        ctx = canvas.getContext('2d');
        if (!ctx) {
          canvas.remove();
          canvas = null;
          return;
        }
      }

      resize();
      running = true;
      last = 0;
      frame = window.requestAnimationFrame(draw);
    }

    function pause() {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }

    /* stop and remove the canvas completely (clean off state) */
    function stop() {
      pause();
      if (canvas) {
        canvas.remove();
        canvas = null;
        ctx = null;
      }
      flakes = [];
      sprites = null;
    }

    function setup() {
      if (listenersReady) return;
      listenersReady = true;

      window.addEventListener('resize', function () {
        if (!running) return;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 150);
      }, { passive: true });

      /* pause drawing while the tab is hidden */
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          pause();
        } else if (enabled && !reduce.matches) {
          start();
        }
      });

      /* follow light/dark switches for the flake colour */
      if (typeof MutationObserver === 'function') {
        new MutationObserver(function () {
          if (ctx) readColor();
        }).observe(root, {
          attributes: true,
          attributeFilter: ['data-theme']
        });
      }

      if (typeof reduce.addEventListener === 'function') {
        reduce.addEventListener('change', function () {
          if (reduce.matches) {
            stop();
          } else if (enabled && !document.hidden) {
            start();
          }
        });
      }
    }

    return { start: start, stop: stop, setup: setup };
  })();

  /* ------------------------------------------------------- init + toggle -- */

  function init() {
    var nav = document.querySelector('header nav');
    var button = null;
    var stateLabel = null;

    function updateButton() {
      if (!button) return;
      button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      button.setAttribute('title', enabled ? 'Turn Christmas theme off' : 'Turn Christmas theme on');
      if (stateLabel) stateLabel.textContent = enabled ? 'On' : 'Off';
    }

    function setEnabled(on, save) {
      enabled = !!on;
      if (save) saveChoice(enabled);
      root.classList.toggle('christmas-mode', enabled);
      updateButton();
      if (enabled && !reduce.matches && !document.hidden) {
        snow.start();
      } else {
        snow.stop();
      }
    }

    /* build the snowflake button from JS so the page markup stays clean.
       It sits at the end of the header nav: inline on desktop, and a row
       inside the mobile menu on phones. */
    if (nav && !nav.querySelector('.xmas-toggle')) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'xmas-toggle';
      button.setAttribute('aria-label', 'Christmas theme');
      button.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
        '<path d="M12 2v20M3.34 7l17.32 10M3.34 17L20.66 7"></path>' +
        '<path d="M12 5.2l-2.1-1.9M12 5.2l2.1-1.9M12 18.8l-2.1 1.9M12 18.8l2.1 1.9"></path>' +
        '<path d="M5.6 8.95l-2.8-.35M5.6 8.95l-.35-2.75M18.4 15.05l2.8.35M18.4 15.05l.35 2.75"></path>' +
        '<path d="M5.6 15.05l-2.8.35M5.6 15.05l-.35 2.75M18.4 8.95l2.8-.35M18.4 8.95l.35-2.75"></path>' +
        '</svg>' +
        '<span class="xmas-toggle-label">Christmas theme</span>' +
        '<span class="xmas-toggle-state" aria-hidden="true"></span>';
      button.addEventListener('click', function () {
        setEnabled(!enabled, true);
      });
      nav.appendChild(button);
      stateLabel = button.querySelector('.xmas-toggle-state');
    }

    updateButton();
    snow.setup();

    if (enabled && !reduce.matches && !document.hidden) {
      snow.start();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

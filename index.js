(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. boot terminal typing — frame-timed so the line appears at a steady pace */
  var typedLine = document.getElementById('typed-line');
  var cursor = document.getElementById('cursor');
  if (typedLine && cursor) {
    var text = 'The operating system is ready! You can restart (reboot) it.';

    if (reduceMotion) {
      typedLine.textContent = text;
      cursor.style.display = 'none';
    } else {
      var start = null;
      var delay = 600;
      var perChar = 60;
      var hideAt = null;

      var typeFrame = function (now) {
        if (start === null) start = now;
        var elapsed = now - start - delay;

        if (elapsed >= 0) {
          var count = Math.min(text.length, Math.floor(elapsed / perChar) + 1);
          typedLine.textContent = text.slice(0, count);

          if (count >= text.length) {
            if (hideAt === null) {
              hideAt = now + 1200;
            } else if (now >= hideAt) {
              cursor.style.display = 'none';
              return;
            }
          }
        }
        window.requestAnimationFrame(typeFrame);
      };

      window.requestAnimationFrame(typeFrame);
    }
  }

  /* 2. rotating 3D cube — a slow idle spin that tilts softly toward the pointer */
  var hero = document.querySelector('.hero');
  var cube = document.getElementById('cube');
  if (hero && cube) {
    var BASE_X = -16;
    var BASE_Y = -32;

    if (reduceMotion) {
      cube.style.transform = 'rotateX(' + BASE_X + 'deg) rotateY(' + BASE_Y + 'deg)';
    } else {
      var terminal = hero.querySelector('.hero-terminal');
      var pointerX = 0;
      var pointerY = 0;
      var smoothX = 0;
      var smoothY = 0;
      var spin = BASE_Y;
      var last = 0;
      var visible = true;

      hero.addEventListener(
        'pointermove',
        function (event) {
          var rect = hero.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          pointerX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
          pointerY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
        },
        { passive: true }
      );

      hero.addEventListener('pointerleave', function () {
        pointerX = 0;
        pointerY = 0;
      });

      if (typeof IntersectionObserver === 'function') {
        new IntersectionObserver(
          function (entries) {
            visible = entries[0].isIntersecting;
          },
          { threshold: 0 }
        ).observe(hero);
      }

      var cubeFrame = function (now) {
        window.requestAnimationFrame(cubeFrame);
        if (!visible) {
          last = 0;
          return;
        }
        if (!last) last = now;

        /* clamp long pauses, e.g. a background tab */
        var dt = Math.min(64, now - last) / 1000;
        last = now;

        spin = (spin + 14 * dt) % 360;

        /* frame-rate independent easing toward the pointer */
        var ease = 1 - Math.pow(0.0015, dt);
        smoothX += (pointerX - smoothX) * ease;
        smoothY += (pointerY - smoothY) * ease;

        var rx = BASE_X - smoothY * 12;
        var ry = spin + smoothX * 14;
        cube.style.transform =
          'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';

        if (terminal) {
          terminal.style.setProperty('--parallax-x', (smoothX * 10).toFixed(2) + 'px');
          terminal.style.setProperty('--parallax-y', (smoothY * 7).toFixed(2) + 'px');
        }
      };

      window.requestAnimationFrame(cubeFrame);
    }
  }
})();

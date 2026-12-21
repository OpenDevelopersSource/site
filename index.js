(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* boot terminal typing — frame-timed so the line appears at a steady pace */
  var typedLine = document.getElementById('typed-line');
  var cursor = document.getElementById('cursor');
  if (!typedLine || !cursor) return;

  var text = 'The operating system is ready! You can restart (reboot) it.';

  if (reduceMotion) {
    typedLine.textContent = text;
    cursor.style.display = 'none';
    return;
  }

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
})();

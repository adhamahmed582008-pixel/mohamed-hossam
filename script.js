(function () {
  var doc = document.documentElement;
  var body = document.body;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.classList.add('js');

  /* ---------- loading screen: the mark writes itself, then it clears ---------- */
  var intro = document.getElementById('intro');
  var clearIntro = function () {
    var el = intro;
    intro = null;
    if (!el) return;
    body.classList.add('is-live');
    el.classList.add('is-clearing');
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 900);
  };

  if (!intro || reduce) {
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    intro = null;
    body.classList.add('is-live');
  } else {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (intro) intro.classList.add('is-drawing');
      });
    });
    window.setTimeout(clearIntro, 1650);
    /* if anything stalls, the site still arrives */
    window.setTimeout(function () { body.classList.add('is-live'); }, 4000);
  }

  /* ---------- portrait: the pointer wipes the plain photo away ---------- */
  var portrait = document.getElementById('portrait');
  var canvas = document.getElementById('trail');
  var alt = document.getElementById('writing');
  if (portrait && canvas && alt && canvas.getContext && !reduce) {
    var ctx = canvas.getContext('2d');
    var mask = document.createElement('canvas');
    var mctx = mask.getContext('2d');
    var probe = document.createElement('canvas');
    var pctx = probe.getContext('2d');
    var img = new Image();
    var ready = false;
    img.onload = function () { ready = true; };
    img.src = alt.getAttribute('src');

    var BRUSH = 82;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var last = null;
    var settled = false;
    var strokes = 0;
    var SETTLE_AFTER_MS = 30000;

    var size = function () {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width * dpr));
      var h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        mask.width = w; mask.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return r;
    };

    /* the photo sits in its box the same way object-fit: contain, bottom aligned */
    var fit = function (c, i, w, h) {
      var s = Math.min(w / i.naturalWidth, h / i.naturalHeight);
      var iw = i.naturalWidth * s;
      var ih = i.naturalHeight * s;
      c.drawImage(i, (w - iw) / 2, h - ih, iw, ih);
    };

    var render = function () {
      var r = canvas.getBoundingClientRect();
      var w = r.width;
      var h = r.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (!ready) return;
      fit(ctx, img, w, h);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(mask, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    };

    var dab = function (x, y) {
      var g = mctx.createRadialGradient(x, y, 0, x, y, BRUSH);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.88, 'rgba(255,255,255,1)');
      g.addColorStop(0.97, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.beginPath();
      mctx.arc(x, y, BRUSH, 0, Math.PI * 2);
      mctx.fill();
    };

    /* how much of the plain photo has been wiped away */
    var coverage = function () {
      var w = 40, h = 60;
      if (probe.width !== w || probe.height !== h) { probe.width = w; probe.height = h; }
      pctx.clearRect(0, 0, w, h);
      pctx.drawImage(mask, 0, 0, w, h);
      var d = pctx.getImageData(0, 0, w, h).data;
      var hit = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 180) hit++;
      return hit / (w * h);
    };

    var settle = function () {
      if (settled) return;
      settled = true;
      portrait.classList.add('is-writing');
      window.setTimeout(function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }, 1000);
    };

    var push = function (x, y) {
      if (last) {
        var dx = x - last.x;
        var dy = y - last.y;
        var steps = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) / 12));
        for (var i = 1; i <= steps; i++) {
          dab(last.x + (dx * i) / steps, last.y + (dy * i) / steps);
        }
      } else {
        dab(x, y);
      }
      last = { x: x, y: y };
      render();
      strokes++;
      if (strokes % 8 === 0 && coverage() > 0.985) settle();
    };

    canvas.addEventListener('pointerenter', function (e) {
      var r = canvas.getBoundingClientRect();
      last = { x: e.clientX - r.left, y: e.clientY - r.top };
    });

    canvas.addEventListener('pointermove', function (e) {
      if (settled || !ready) return;
      size();
      var r = canvas.getBoundingClientRect();
      push(e.clientX - r.left, e.clientY - r.top);
    });

    canvas.addEventListener('pointerleave', function () { last = null; });

    window.addEventListener('resize', function () {
      if (settled) return;
      size();
      render();
    });

    /* fallback for someone who never moves the pointer */
    window.setTimeout(function () {
      if (!settled && coverage() < 0.985) settle();
    }, SETTLE_AFTER_MS);
  }

  /* ---------- sections arrive as they are reached ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('.rv'));
  if (items.length && !reduce && 'IntersectionObserver' in window) {
    var groups = document.querySelectorAll('.group');
    for (var g = 0; g < groups.length; g++) {
      var inGroup = groups[g].querySelectorAll('.rv');
      for (var k = 0; k < inGroup.length; k++) inGroup[k].setAttribute('data-rv', k);
    }

    doc.classList.add('reveal-ready');

    var show = function (el) {
      var step = Math.min(Number(el.getAttribute('data-rv')) || 0, 4);
      window.setTimeout(function () { el.classList.add('is-in'); }, step * 80);
    };

    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        show(entries[i].target);
        io.unobserve(entries[i].target);
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });

    for (var n = 0; n < items.length; n++) io.observe(items[n]);

    /* If anything on screen never gets its callback, it still shows up. */
    window.setTimeout(function () {
      for (var m = 0; m < items.length; m++) {
        var el = items[m];
        if (el.classList.contains('is-in')) continue;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
      }
    }, 1500);
  }
})();

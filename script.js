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

  /* ---------- portrait: the pointer lets the second photo through ---------- */
  var portrait = document.getElementById('portrait');
  var canvas = document.getElementById('trail');
  var alt = document.getElementById('writing');
  if (portrait && canvas && alt && canvas.getContext && !reduce) {
    var ctx = canvas.getContext('2d');
    var mask = document.createElement('canvas');
    var mctx = mask.getContext('2d');
    var img = new Image();
    var ready = false;
    img.onload = function () { ready = true; };
    img.src = alt.getAttribute('src');

    var TRAIL_LIFE = 1200;
    var BRUSH = 82;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pts = [];
    var last = null;
    var raf = 0;
    var live = false;

    /* the page opens on the plain photo; the writing one takes over for good
       after a while on the site, or after a few passes of the pointer */
    var settled = false;
    var passes = 0;
    var SETTLE_AFTER_MS = 30000;
    var SETTLE_AFTER_PASSES = 4;
    var settle = function () {
      if (settled) return;
      settled = true;
      portrait.classList.remove('is-hover');
      portrait.classList.add('is-writing');
      pts = [];
      if (raf) cancelAnimationFrame(raf);
      live = false;
      window.setTimeout(function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }, 1200);
    };
    window.setTimeout(settle, SETTLE_AFTER_MS);

    var size = function () {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width * dpr));
      var h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (mask.width !== w || mask.height !== h) { mask.width = w; mask.height = h; }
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

    var frame = function (now) {
      var r = size();
      var w = r.width;
      var h = r.height;
      mctx.clearRect(0, 0, w, h);
      mctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var age = (now - p.t) / TRAIL_LIFE;
        if (age >= 1) continue;
        var a = Math.pow(1 - age, 1.5);
        var g = mctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, BRUSH);
        g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
        g.addColorStop(0.88, 'rgba(255,255,255,' + a + ')');
        g.addColorStop(0.97, 'rgba(255,255,255,' + (a * 0.45) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        mctx.fillStyle = g;
        mctx.beginPath();
        mctx.arc(p.x, p.y, BRUSH, 0, Math.PI * 2);
        mctx.fill();
      }
      mctx.globalCompositeOperation = 'source-over';

      ctx.clearRect(0, 0, w, h);
      
      fit(ctx, img, w, h);
      if ('filter' in ctx) ctx.filter = 'none';
      ctx.globalCompositeOperation = 'destination-in';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(mask, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      var kept = [];
      for (var j = 0; j < pts.length; j++) {
        if (now - pts[j].t < TRAIL_LIFE) kept.push(pts[j]);
      }
      pts = kept;
      if (pts.length) {
        raf = requestAnimationFrame(frame);
      } else {
        live = false;
        ctx.clearRect(0, 0, w, h);
      }
    };

    var push = function (x, y, now) {
      if (last) {
        var dx = x - last.x;
        var dy = y - last.y;
        var steps = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) / 14));
        for (var i = 1; i <= steps; i++) {
          pts.push({ x: last.x + (dx * i) / steps, y: last.y + (dy * i) / steps, t: now });
        }
      } else {
        pts.push({ x: x, y: y, t: now });
      }
      last = { x: x, y: y };
    };

    canvas.addEventListener('pointerenter', function () {
      last = null;
      if (settled) return;
      portrait.classList.add('is-hover');
      passes++;
      if (passes >= SETTLE_AFTER_PASSES) settle();
    });

    canvas.addEventListener('pointermove', function (e) {
      if (settled) return;
      if (!ready) return;
      var r = canvas.getBoundingClientRect();
      push(e.clientX - r.left, e.clientY - r.top, performance.now());
      if (!live) {
        live = true;
        raf = requestAnimationFrame(frame);
      }
    });

    canvas.addEventListener('pointerleave', function () {
      last = null;
      if (!settled) portrait.classList.remove('is-hover');
    });

    window.addEventListener('resize', function () {
      if (!live) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    });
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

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
        g.addColorStop(0.42, 'rgba(255,255,255,' + (a * 0.98) + ')');
        g.addColorStop(0.78, 'rgba(255,255,255,' + (a * 0.55) + ')');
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

    canvas.addEventListener('pointerenter', function () { last = null; });

    canvas.addEventListener('pointermove', function (e) {
      if (!ready) return;
      var r = canvas.getBoundingClientRect();
      push(e.clientX - r.left, e.clientY - r.top, performance.now());
      if (!live) {
        live = true;
        raf = requestAnimationFrame(frame);
      }
    });

    canvas.addEventListener('pointerleave', function () { last = null; });

    window.addEventListener('resize', function () {
      if (!live) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    });
  }

  /* ---------- portrait: the plain photo fades away after half a minute ---------- */
  var settling = document.getElementById('portrait');
  if (settling) {
    window.setTimeout(function () { settling.classList.add('is-settled'); }, 30000);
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

  /* ---------- magazine pages enlarge where they sit ---------- */
  (function () {
    var pages = Array.prototype.slice.call(document.querySelectorAll('.press-page img, .press-cover img, .cred-doc img'));
    if (!pages.length) return;

    var ov = document.createElement('div');
    ov.className = 'zoomer';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Magazine page, enlarged');
    ov.innerHTML = '<button class="zoomer-close" type="button" aria-label="Close">&times;</button>' +
                   '<img class="zoomer-img" alt="" />' +
                   '<button class="zoomer-zoom" type="button">Zoom &times;2</button>';
    document.body.appendChild(ov);

    var oimg = ov.querySelector('.zoomer-img');
    var zoomBtn = ov.querySelector('.zoomer-zoom');
    var closeBtn = ov.querySelector('.zoomer-close');
    var levels = [1, 2, 3];
    var li = 0;
    var opener = null;

    function fitWidth() { return Math.min(window.innerWidth, 1200); }

    function setSize(level, keep) {
      var prev = oimg.getBoundingClientRect();
      var cx = (ov.scrollLeft + ov.clientWidth / 2 - prev.left) / Math.max(1, prev.width);
      var cy = (ov.scrollTop + ov.clientHeight / 2 - prev.top) / Math.max(1, prev.height);
      oimg.style.width = Math.round(fitWidth() * levels[level]) + 'px';
      var r = oimg.getBoundingClientRect();
      if (keep) {
        ov.scrollLeft = Math.max(0, r.left + cx * r.width - ov.clientWidth / 2);
        ov.scrollTop = Math.max(0, r.top + cy * r.height - ov.clientHeight / 2);
      }
      zoomBtn.innerHTML = levels[level] === 1 ? 'Zoom &times;2' : levels[level] === 2 ? 'Zoom &times;3' : 'Fit page';
    }

    function open(src) {
      opener = src;
      oimg.src = src.getAttribute('data-full') || src.currentSrc || src.src;
      oimg.alt = src.alt || '';
      li = 0;
      ov.classList.add('is-open');
      body.classList.add('is-zooming');
      oimg.style.width = Math.round(fitWidth()) + 'px';
      oimg.style.transition = 'none';
      oimg.style.transform = 'none';
      var to = oimg.getBoundingClientRect();
      var from = src.getBoundingClientRect();
      var s = Math.max(0.02, from.width / Math.max(1, to.width));
      oimg.style.transform = 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + s + ')';
      window.requestAnimationFrame(function () {
        oimg.style.transition = 'transform 300ms cubic-bezier(.2,.7,.2,1)';
        oimg.style.transform = 'translate(0,0) scale(1)';
      });
      zoomBtn.innerHTML = 'Zoom &times;2';
      closeBtn.focus();
    }

    function close() {
      if (!ov.classList.contains('is-open')) return;
      ov.classList.remove('is-open');
      body.classList.remove('is-zooming');
      oimg.removeAttribute('style');
      ov.scrollTop = 0;
      ov.scrollLeft = 0;
      if (opener && opener.focus) opener.focus();
    }

    for (var i = 0; i < pages.length; i++) {
      (function (img) {
        img.setAttribute('role', 'button');
        img.setAttribute('tabindex', '0');
        img.setAttribute('aria-label', (img.alt || 'Magazine page') + ' Tap to enlarge');
        img.addEventListener('click', function () { open(img); });
        img.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); open(img); }
        });
      })(pages[i]);
    }

    closeBtn.addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    zoomBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      li = (li + 1) % levels.length;
      setSize(li, true);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('resize', function () { if (ov.classList.contains('is-open')) setSize(li, true); });
  })();

})();

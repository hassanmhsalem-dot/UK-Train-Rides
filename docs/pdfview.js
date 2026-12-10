/* pdfview.js - the project document as a book inside the page.
   PDF.js and the PDF itself are vendored and only downloaded when the
   Documentation station is opened, so the rest of the site keeps its weight. */
(function () {
  'use strict';

  var PDFJS = 'vendor/pdfjs/pdf.min.js';
  var WORKER = 'vendor/pdfjs/pdf.worker.min.js';

  var root = null, frame = null, canvas = null, ctx = null;
  var pdf = null, total = 0, pageNo = 1, mode = 'width', lastW = 0;
  var booting = null, rendering = false, pending = false;

  function vq(k) { return (window.__V && window.__V[k]) || '1'; }
  function stat(txt, bad) {
    var el = document.getElementById('bkstat');
    if (!el) return;
    el.textContent = txt;
    el.classList.toggle('bad', !!bad);
  }

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = function () { rej(new Error('could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function boot() {
    if (booting) return booting;
    stat('loading the document, once…');
    booting = loadScript(PDFJS + '?v=' + vq('pdfjs')).then(function () {
      var lib = window.pdfjsLib;
      if (!lib) throw new Error('PDF.js did not start');
      lib.GlobalWorkerOptions.workerSrc = WORKER + '?v=' + vq('pdfworker');
      return lib.getDocument({ url: root.dataset.src, isEvalSupported: false }).promise;
    }).then(function (doc) {
      pdf = doc;
      total = doc.numPages;
      document.getElementById('bkpages').textContent = total;
      return render(1);
    }).then(function () {
      stat('');
    }).catch(function (err) {
      stat('could not open the document: ' + err, true);
      booting = null;
      throw err;
    });
    return booting;
  }

  function render(n) {
    if (!pdf) return Promise.resolve();
    pageNo = Math.min(Math.max(1, n), total);
    if (rendering) { pending = true; return Promise.resolve(); }
    var w = frame.clientWidth;
    if (!w) return Promise.resolve();
    lastW = w;
    rendering = true;
    document.getElementById('bkpage').textContent = pageNo;
    document.getElementById('bkprev').disabled = pageNo <= 1;
    document.getElementById('bknext').disabled = pageNo >= total;
    return pdf.getPage(pageNo).then(function (page) {
      var base = page.getViewport({ scale: 1 });
      var pad = 2;
      var availW = w - pad * 2;
      var availH = Math.round(window.innerHeight * 0.74);
      var scale = availW / base.width;
      if (mode === 'page') scale = Math.min(scale, availH / base.height);
      var vp = page.getViewport({ scale: scale });
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(vp.width * dpr);
      canvas.height = Math.floor(vp.height * dpr);
      canvas.style.width = Math.floor(vp.width) + 'px';
      canvas.style.height = Math.floor(vp.height) + 'px';
      var t = page.render({ canvasContext: ctx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
      return t.promise.then(function () {
        rendering = false;
        if (pending) { pending = false; return render(pageNo); }
      });
    }).catch(function (err) {
      rendering = false;
      stat('could not draw page ' + pageNo + ': ' + err, true);
    });
  }

  function go(delta) { render(pageNo + delta); }

  function prime() {
    if (!root || booting) return;
    boot();
  }
  window.__primePdf = prime;

  function setMode(m) {
    mode = m;
    var w = document.getElementById('bkfitw'), p = document.getElementById('bkfitp');
    if (w) w.classList.toggle('on', m === 'width');
    if (p) p.classList.toggle('on', m === 'page');
    render(pageNo);
  }

  function onClick(e) {
    if (!root) return;
    if (e.target.closest('#bkprev')) { go(-1); return; }
    if (e.target.closest('#bknext')) { go(1); return; }
    if (e.target.closest('#bkfitw')) { setMode('width'); return; }
    if (e.target.closest('#bkfitp')) { setMode('page'); return; }
  }

  function init() {
    root = document.getElementById('book');
    if (!root) return;
    frame = document.getElementById('bookframe');
    canvas = document.getElementById('bkcanvas');
    ctx = canvas.getContext('2d');
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', function (e) {
      var st = document.getElementById('st-docs');
      if (!st || !st.classList.contains('on') || !pdf) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { go(1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { go(-1); }
    });
    var redo = null;
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        clearTimeout(redo);
        redo = setTimeout(function () {
          if (pdf && frame.clientWidth && frame.clientWidth !== lastW) render(pageNo);
        }, 160);
      }).observe(frame);
    }
    var st = document.getElementById('st-docs');
    if (st && st.classList.contains('on')) prime();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* Tableau Live tab: mounts the standalone renderer built from the .twbx.
   The bundle is loaded the first time this tab is opened, not on first paint. */
(function () {
  'use strict';

  var BASE = 'ukrail-tableau-live/';
  var ORDER = [
    ['revenue-overview', 'Revenue Overview'],
    ['operations', 'Operations Analysis'],
    ['routes-stations', 'Routes & Stations Analysis'],
    ['passenger-ticketing', 'Passenger & Ticketing Analysis'],
    ['story', 'Story']
  ];
  var FILES = [
    BASE + 'engine/ukrail-engine.css',
    BASE + 'data/ukrail-data.js',
    BASE + 'engine/ukrail-engine.js',
    BASE + 'dashboards/revenue-overview.js',
    BASE + 'dashboards/operations.js',
    BASE + 'dashboards/routes-stations.js',
    BASE + 'dashboards/passenger-ticketing.js',
    BASE + 'dashboards/story.js'
  ];

  var loaded = null;
  var current = 'revenue-overview';
  var HOST = null;

  function vq(path) {
    var v = (window.__V || {})[path];
    return v ? '?v=' + v : '';
  }

  function loadOne(path) {
    return new Promise(function (res, rej) {
      var href = path + vq(path);
      var settled = false, timer = null;
      function ok() { if (settled) return; settled = true; clearTimeout(timer); res(); }
      function bad(what) { if (settled) return; settled = true; clearTimeout(timer); rej(new Error(what + ' ' + path)); }
      /* a request that never settles used to leave this panel on "opening the workbook"
         for good. Give every file a ceiling, so a dropped fetch ends in something the
         presenter can act on instead of an empty frame. */
      timer = setTimeout(function () { bad('timed out loading'); }, 25000);
      if (/\.css$/.test(path)) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = href;
        l.onload = ok;
        l.onerror = function () { bad('could not load'); };
        document.head.appendChild(l);
        return;
      }
      var s = document.createElement('script');
      s.src = href;
      s.onload = ok;
      s.onerror = function () { bad('could not load'); };
      document.head.appendChild(s);
    });
  }

  function ensureLoaded() {
    if (loaded) return loaded;
    loaded = FILES.reduce(function (p, f) {
      return p.then(function () { return loadOne(f); });
    }, Promise.resolve()).catch(function (e) {
      loaded = null;   /* a failed attempt must not poison every later try */
      throw e;
    });
    return loaded;
  }

  function pills(bar) {
    bar.innerHTML = ORDER.map(function (o) {
      return '<button type="button" class="tbl-pill' + (o[0] === current ? ' on' : '') +
        '" data-tb="' + o[0] + '">' + o[1] + '</button>';
    }).join('');
    bar.querySelectorAll('[data-tb]').forEach(function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-tb')); });
    });
  }

  /* how many selections the current dashboard is carrying: one cross-filter plus
     each quick filter that is not at its default */
  function filteredCount() {
    var host = HOST && HOST.querySelector('#tblhost');
    var el = host && host.querySelector('[data-ukrail-dashboard]');
    var st = el && el.ukrail && el.ukrail.state;
    if (!st) return 0;
    var n = st.cross ? 1 : 0;
    Object.keys(st.quick || {}).forEach(function (k) {
      var f = st.quick[k];
      if (f && ((f.range && f.range.length) || (f.set && Object.keys(f.set).length))) n++;
    });
    return n;
  }

  function syncBar() {
    if (!HOST) return;
    var n = filteredCount();
    var rb = HOST.querySelector('#tblreset');
    if (rb) { rb.disabled = n === 0; rb.classList.toggle('is-on', n > 0); }
    var note = HOST.querySelector('#tblnote');
    if (note) note.textContent = n
      ? 'cross-filtered: ' + n + ' selection' + (n > 1 ? 's' : '')
      : 'original view';
  }

  function show(id) {
    current = id;
    var bar = HOST.querySelector('#tblbar');
    var host = HOST.querySelector('#tblhost');
    pills(bar);
    host.innerHTML = '';
    if (id === 'story') {
      var el = document.createElement('div');
      host.appendChild(el);
      if (window.UKRAIL && window.UKRAIL.mountStory) window.UKRAIL.mountStory(el);
      syncBar();
      return;
    }
    var d = document.createElement('div');
    d.setAttribute('data-ukrail-dashboard', id);
    host.appendChild(d);
    if (window.UKRAIL && window.UKRAIL.mountAll) window.UKRAIL.mountAll();
    syncBar();
  }

  function build(panel) {
    if (panel.dataset.built) return;
    panel.dataset.built = '1';
    HOST = panel;
    panel.innerHTML =
      '<div class="tblwrap">' +
      '<div class="tblbar-row"><div class="tblbar" id="tblbar"></div>' +
      '<span class="lvtop-note" id="tblnote" aria-live="polite">original view</span>' +
      '<button class="lvreset" id="tblreset" type="button">Reset</button></div>' +
      '<div class="tblhost" id="tblhost"><div class="lvnote">opening the workbook\u2026</div></div>' +
      '<div class="lvfoot"><span class="lvhonest">Live rebuild by this site from its own data, laid out from the .twbx. ' +
      'Not Tableau running here.</span></div>' +
      '</div>';
    panel.querySelector('#tblreset').addEventListener('click', function () { show(current); });
    /* the engine fires ukrail-draw on every redraw, so the caption and the dimmed
       Reset follow the dashboard's real filter state instead of a guess */
    panel.addEventListener('ukrail-draw', syncBar);
    pills(panel.querySelector('#tblbar'));
    ensureLoaded().then(function () {
      show(current);
        }).catch(function (e) {
      var h = panel.querySelector('#tblhost');
      h.innerHTML = '<div class="lvnote bad">could not open the workbook: ' +
        (e && e.message ? e.message : 'load failed') +
        ' <button class="tbl-pill" type="button" data-lvretry="1">Try again</button></div>';
      var b = h.querySelector('[data-lvretry]');
      if (b) b.addEventListener('click', function () { delete panel.dataset.built; build(panel); });
    });
  }

  /* warm the bundle in the background: the presenter opens the Tools stop long
     before he clicks this tool, so let the files arrive in the meantime */
  function warm() { try { ensureLoaded().catch(function () { }); } catch (e) { } }

  window.TBLive = { build: build, warm: warm };
})();

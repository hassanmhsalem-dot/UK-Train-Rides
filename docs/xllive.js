/* Excel Live tab: mounts the standalone renderer built from the .xlsx.
   The bundle is loaded the first time this tab is opened, not on first paint. */
(function () {
  'use strict';

  var BASE = 'ukrail-excel-live/';
  var FILES = [
    BASE + 'uk-rail-dashboard.css',
    BASE + 'data/uk-rail-data.js',
    BASE + 'uk-rail-engine.js',
    BASE + 'uk-rail-charts.js',
    BASE + 'uk-rail-dashboard.js',
    BASE + 'uk-rail-sheets.js'
  ];

  var loaded = null;
  var current = '01_Dashboard';
  var HOST = null;
  var dash = null;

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

  function sheetOrder() {
    var o = (window.UKRailSheets && window.UKRailSheets.order) || [];
    if (o.indexOf('01_Dashboard') < 0) o = ['01_Dashboard'].concat(o);
    return o;
  }

  function pills(bar) {
    bar.innerHTML = sheetOrder().map(function (name) {
      return '<button type="button" class="tbl-pill' + (name === current ? ' on' : '') +
        '" data-xl="' + name + '">' + name.replace(/_/g, ' ') + '</button>';
    }).join('');
    bar.querySelectorAll('[data-xl]').forEach(function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-xl')); });
    });
  }

  /* how many slicers are off their (All) default on the sheet that has them */
  function filteredCount() {
    if (!dash || !dash.getFilter) return 0;
    var f = dash.getFilter() || {}, n = 0;
    Object.keys(f).forEach(function (k) { if (f[k] && f[k] !== 'All') n++; });
    return n;
  }

  function syncBar() {
    if (!HOST) return;
    var n = filteredCount();
    var rb = HOST.querySelector('#xlreset');
    if (rb) { rb.disabled = n === 0; rb.classList.toggle('is-on', n > 0); }
    var note = HOST.querySelector('#xlnote');
    if (note) note.textContent = n
      ? 'filtered: ' + n + ' slicer' + (n > 1 ? 's' : '')
      : 'original view';
  }

  function show(name) {
    current = name;
    var bar = HOST.querySelector('#xlbar');
    var host = HOST.querySelector('#xlhost');
    pills(bar);
    if (dash) { try { dash.destroy(); } catch (e) {} dash = null; }
    host.innerHTML = '';
    if (name === '01_Dashboard') {
      /* the sheet is 2025x925 and scales itself; let the host take its height so the
         bottom of the sheet is never cut off, in the page or in fullscreen */
      host.style.height = 'auto';
      var d = document.createElement('div');
      host.appendChild(d);
      if (window.UKRailDashboard) {
        dash = window.UKRailDashboard.mount(d, {
          fit: true,
          imgBase: BASE + 'img/',
          /* the workbook's own rail buttons open the sheet that holds their pivot */
          onNav: function (name) { show(name); }
        });
        if (dash && dash.onChange) dash.onChange(syncBar);
      }
    } else if (window.UKRailSheets) {
      /* a pivot sheet is taller than the frame: let the stylesheet size the scroll box
         (an inline height left over from the dashboard sheet would override it and the
         bottom of the table and the chart under it would be unreachable) */
      host.style.height = '';
      window.UKRailSheets.render(name, host);
      /* the pivot sheets draw the workbook's own nav icons with paths relative to the
         bundle root; the site serves the bundle from a subfolder, so re-base them */
      host.querySelectorAll('img').forEach(function (i) {
        var src = i.getAttribute('src') || '';
        if (src.indexOf('img/') === 0) i.setAttribute('src', BASE + src);
      });
    }
    syncBar();
  }

  function build(panel) {
    if (panel.dataset.built) return;
    panel.dataset.built = '1';
    HOST = panel;
    panel.innerHTML =
      '<div class="tblwrap">' +
      '<div class="tblhost xlhost" id="xlhost"><div class="lvnote">opening the workbook\u2026</div></div>' +
      '<div class="tblbar-row xlbar-row"><div class="tblbar" id="xlbar"></div>' +
      '<span class="lvtop-note" id="xlnote" aria-live="polite">original view</span>' +
      '<button class="lvreset" id="xlreset" type="button">Reset</button></div>' +
      '<div class="lvfoot"><span class="lvhonest">Live rebuild by this site from its own data, laid out from the .xlsx. ' +
      'Not Excel running here.</span></div>' +
      '</div>';
    panel.querySelector('#xlreset').addEventListener('click', function () {
      if (dash && dash.reset) dash.reset(); else show(current);
      syncBar();
    });
    ensureLoaded().then(function () {
      /* the sheets module mounts its own hidden dashboard with a relative img base;
         point every mount at the bundle folder so nothing requests /img/ */
      if (window.UKRailDashboard && !window.UKRailDashboard.__based) {
        var _m = window.UKRailDashboard.mount;
        window.UKRailDashboard.mount = function (el, opts) {
          opts = opts || {};
          var base = opts.imgBase || 'img/';
          if (base.indexOf('img/') === 0) opts.imgBase = BASE + base;
          return _m(el, opts);
        };
        window.UKRailDashboard.__based = true;
      }
      show(current);
      window.addEventListener('resize', function () {
        if (dash && current === '01_Dashboard') { try { dash.refresh(); } catch (e) {} }
      });
        }).catch(function (e) {
      var h = panel.querySelector('#xlhost');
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

  window.XLLive = { build: build, warm: warm };
})();

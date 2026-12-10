/* app.js - station navigation, charts, counters, tabs for the static build */
  /* ---- reset a chart back to the view it opened with ---- */
var PLOT_CONF = { responsive: true, displayModeBar: 'hover', displaylogo: false,
                    showTips: false, modeBarButtons: [['resetScale2d']] };

function axisRanges(gd) {
    var out = {}, fl = gd && gd._fullLayout;
    if (!fl) return out;
    Object.keys(fl).forEach(function (k) {
      if (/^[xy]axis\d*$/.test(k) && fl[k] && fl[k].range) out[k] = fl[k].range.slice();
    });
    return out;
}

function resetView(gd) {
    if (!gd || !gd._fullLayout || !gd._resetRanges) return;
    var rel = {};
    Object.keys(gd._resetRanges).forEach(function (k) { rel[k + '.range'] = gd._resetRanges[k]; });
    if (!Object.keys(rel).length) return;
    Plotly.relayout(gd, rel);
}

function attachReset(el, gd) {
    gd._resetRanges = axisRanges(gd);
    if (!Object.keys(gd._resetRanges).length) return;  /* pie and other axis-less charts: nothing to reset */
    el.classList.add('hasreset');
    var old = el.querySelector('.resetview');
    if (old) old.remove();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'resetview';
    b.title = 'Reset zoom · رجّع الرسمة زي ما كانت';
    b.setAttribute('aria-label', 'Reset zoom · رجّع الرسمة زي ما كانت');
    b.innerHTML = '<span class="rv-ic" aria-hidden="true">&#8634;</span><span class="rv-lb">Reset</span>';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); resetView(gd); });
    el.appendChild(b);
}

(function () {
  var SPECS = JSON.parse(document.getElementById('chart-specs').textContent || '{}');
  var KEYS = Array.prototype.map.call(document.querySelectorAll('.station'), function (s) { return s.dataset.key; });
  var rendered = {};
  var current = KEYS[0];

  function chartsFor(key) {
    var sec = document.getElementById('st-' + key);
    if (!sec || rendered[key]) return;
    rendered[key] = true;
    var specs = SPECS[key] || [];
    sec.querySelectorAll('.chart[data-chart]').forEach(function (el) {
      var spec = specs[+el.dataset.chart];
      if (!spec || !window.Plotly) return;
      var layout = Object.assign({}, spec.layout, {
        autosize: true, margin: spec.layout.margin || { l: 50, r: 20, t: 40, b: 50 },
        paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        font: Object.assign({ color: '#C6D5E8', family: '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif' }, spec.layout.font || {})
      });
      Plotly.newPlot(el, spec.data, layout, PLOT_CONF).then(function (gd) { attachReset(el, gd); });
    });
    countUp(sec);
  }

  function countUp(sec) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sec.querySelectorAll('.kpi .n, .bignum .n').forEach(function (el) {
      var m = /^([^0-9]*)([\d,]+(?:\.\d+)?)(.*)$/.exec(el.textContent.trim());
      if (!m) return;
      var target = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length;
      var t0 = performance.now(), dur = 1100;
      function tick(now) {
        var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = m[1] + (target * e).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  var booted = false;

  function slowMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* the stop rail: the little train drives to the stop you are on, the stops behind it
     stay tinted, and the funnel puffs while it moves. Purely visual - it never delays a
     navigation, never takes a click and never changes the size of the rail. */
  function railTrain(prevIdx, key, animate) {
    var sec = document.querySelector('.station.on');
    if (!sec) return;
    var route = sec.querySelector('.route');
    if (!route) return;
    var sts = Array.prototype.slice.call(route.querySelectorAll('.st'));
    if (!sts.length) return;
    var idx = -1;
    sts.forEach(function (s, i) { if (s.classList.contains('on')) idx = i; });
    var passed = idx < 0 ? sts.length : idx;
    sts.forEach(function (s, i) { s.classList.toggle('past', i < passed && !s.classList.contains('on')); });
    var tr = route.querySelector('.train');
    if (!tr || idx < 0) return;
    if (!tr.querySelector('.smoke')) {
      for (var k = 0; k < 3; k++) {
        var sp = document.createElement('span');
        sp.className = 'smoke';
        tr.appendChild(sp);
      }
    }
    /* the chug animation owns the transform, so the box is centred by arithmetic
       instead of translateX(-50%): that keeps the train on the dot either way */
    tr.style.transform = 'none';
    var half = tr.offsetWidth / 2;
    function box(i) {
      var d = sts[i].querySelector('.dot');
      return d.offsetLeft + d.offsetWidth / 2 - half;
    }
    var to = box(idx), prev = prevIdx;
    var move = !!animate && !slowMotion() && prev >= 0 && prev < sts.length && prev !== idx;
    tr.style.transition = 'none';
    tr.style.left = (move ? box(prev) : to) + 'px';
    void tr.offsetWidth;
    if (!move) { tr.style.transition = ''; return; }
    tr.classList.add('moving');
    requestAnimationFrame(function () {
      tr.style.transition = '';
      tr.style.left = to + 'px';
      window.setTimeout(function () { tr.classList.remove('moving'); }, 1100);
    });
  }

  /* Pull the Tableau and Excel live bundles in the background as soon as the Tools
     stop opens, so the first click on either tool is instant instead of waiting on a
     megabyte of data. Nothing in here may throw or hold up the page: a failed warm-up
     is silent, and the viewer retries when it is actually opened. */
  function warmViewers() {
    window.setTimeout(function () {
      try { if (window.TBLive && window.TBLive.warm) window.TBLive.warm(); } catch (e) { }
      try { if (window.XLLive && window.XLLive.warm) window.XLLive.warm(); } catch (e) { }
    }, 800);
  }

  function go(key, push) {
    if (key === 'data') key = 'home';
    if (!key || KEYS.indexOf(key) < 0) return;
    var prevKey = current, first = !booted;
    var prevSec = document.querySelector('.station.on'), prevIdx = -1;
    if (prevSec) {
      var pst = prevSec.querySelectorAll('.route .st');
      for (var pi = 0; pi < pst.length; pi++) if (pst[pi].classList.contains('on')) prevIdx = pi;
    }
    booted = true;
    current = key;
    document.querySelectorAll('.station').forEach(function (s) { s.classList.toggle('on', s.dataset.key === key); });
    document.querySelectorAll('.navbtn').forEach(function (b) { b.classList.toggle('on', b.dataset.go === key); });
    window.scrollTo({ top: 0, behavior: 'auto' });
    chartsFor(key);
    if (key === 'tools' && window.__primePy) window.__primePy();
    if (key === 'tools') warmViewers();
    if (key === 'docs') primeDocs();
    if (push !== false && history.replaceState) history.replaceState(null, '', '#' + key);
    railTrain(prevIdx, key, !first);
  }

  window.addEventListener('resize', function () { railTrain(-1, current, false); });

  document.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-go]');
    if (nav) { go(nav.dataset.go); return; }
    var tab = e.target.closest('.tabbtn');
    if (tab) {
      var box = tab.closest('.tabs');
      box.querySelectorAll('.tabbtn').forEach(function (b) { b.classList.toggle('on', b === tab); });
      box.querySelectorAll('.tabpane').forEach(function (p) { p.classList.toggle('on', p.dataset.pane === tab.dataset.tab); });
      return;
    }
    var pill = e.target.closest('.pill');
    if (pill && pill.parentElement.classList.contains('pills')) {
      pill.parentElement.querySelectorAll('.pill').forEach(function (b) { b.classList.toggle('on', b === pill); });
    }
  });

  window.addEventListener('hashchange', function () { go(location.hash.slice(1), false); });
  go((location.hash || '').slice(1) || KEYS[0], false);
})();

/* the document viewer is only fetched when its station opens */
function primeDocs() {
  if (window.__primePdf) { window.__primePdf(); return; }
  if (window.__pdfLoading) return;
  window.__pdfLoading = true;
  var s = document.createElement('script');
  s.src = 'pdfview.js?v=' + ((window.__V && window.__V['pdfview.js']) || '1');
  s.onload = function () { if (window.__primePdf) window.__primePdf(); };
  document.head.appendChild(s);
}
window.__primeDocs = primeDocs;

/* ---- tools station: tool tabs, sub tabs, in-browser SQL (sql.js) ---- */
(function () {
  var PRESETS = null, db = null, dbPromise = null, lastPreset = null;

  document.addEventListener('click', function (e) {
    var tool = e.target.closest('.tools-row .tool');
    if (tool) {
      var name = tool.dataset.tool;
      tool.parentElement.querySelectorAll('.tool').forEach(function (t) { t.classList.toggle('on', t === tool); });
      var st = document.getElementById('st-tools');
      st.querySelectorAll('.toolpanel').forEach(function (p) { p.classList.toggle('on', p.dataset.tool === name); });
      if (name === 'SQL Server') primeDb();
      if (name === 'Python' && window.__primePy) window.__primePy();
      return;
    }
    var sp = e.target.closest('.subpills .pill');
    if (sp) {
      var box = sp.closest('.toolpanel');
      box.querySelectorAll('.subpills .pill').forEach(function (b) { b.classList.toggle('on', b === sp); });
      box.querySelectorAll('.subpane').forEach(function (p) { p.classList.toggle('on', p.dataset.view === sp.dataset.view); });
      if (sp.dataset.view === 'play') primeDb();
      if (sp.dataset.view === 'nb' && window.__primePy) window.__primePy();
      return;
    }
    var q = e.target.closest('.pgq');
    if (q) {
      lastPreset = +q.dataset.preset;
      var ta = document.getElementById('sqlinput');
      ta.value = PRESETS[lastPreset].sql;
      if (window.__paintSql) window.__paintSql();
      runSql();
      return;
    }
    if (e.target.closest('#sqlrun')) { lastPreset = null; runSql(); return; }
  });

  function stat(txt, bad) {
    var el = document.getElementById('sqlstat');
    el.textContent = txt; el.classList.toggle('bad', !!bad);
  }

  function vq(k) { return (window.__V && window.__V[k]) || '1'; }

  function loadPresets() {
    if (!PRESETS) PRESETS = fetch('presets.json?v=' + vq('presets')).then(function (r) { return r.json(); }).then(function (d) { PRESETS = d; return d; });
    return PRESETS;
  }

  function primeDb() {
    if (dbPromise) return dbPromise;
    stat('loading the database (1.1 MB, once)…');
    dbPromise = loadPresets().then(function () {
      return new Promise(function (res, rej) {
        var raw = null, SQLlib = null;
        function ready() { db = new SQLlib.Database(raw); res(db); }
        function grab() {
          fetch('railway.sqlite.gz?v=' + vq('dbgz')).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
            if (window.DecompressionStream) {
              return new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip')))
                .arrayBuffer().then(function (a) { raw = new Uint8Array(a); });
            }
            return fetch('railway.sqlite?v=' + vq('db')).then(function (r) { return r.arrayBuffer(); })
              .then(function (a) { raw = new Uint8Array(a); });
          }).then(ready).catch(rej);
        }
        function withLib() {
          initSqlJs({ locateFile: function (f) { return 'vendor/' + f; } })
            .then(function (SQL) { SQLlib = SQL; grab(); }).catch(rej);
        }
        if (window.initSqlJs) return withLib();
        var sc = document.createElement('script');
        sc.src = 'vendor/sql-wasm.js?v=' + vq('wasmjs'); sc.onload = withLib; sc.onerror = rej;
        document.head.appendChild(sc);
      });
    }).then(function () { stat('database ready · 31,653 journeys'); return db; })
      .catch(function (err) { stat('could not load the database: ' + err, true); throw err; });
    return dbPromise;
  }

  function table(cols, rows) {
    var head = cols.map(function (c) { return '<th>' + c + '</th>'; }).join('');
    var body = rows.slice(0, 300).map(function (r) {
      return '<tr>' + r.map(function (v) { return '<td>' + (v === null ? '<i>NULL</i>' : v) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="tblwrap"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + body +
      '</tbody></table></div>' + (rows.length > 300 ? '<div class="small-note">showing the first 300 of ' + rows.length.toLocaleString() + ' rows</div>' : '');
  }

  function explain(p) {
    var e = p.explain, el = document.getElementById('sqlexplain');
    el.innerHTML = '<div class="explain-box">' +
      '<div class="en"><b>Question</b></div><div class="ar">' + e.q + '</div>' +
      '<div class="en"><b>Insight</b></div><div class="ar">' + e.insight + '</div>' +
      '<div class="en"><b>Why this chart</b></div><div class="ar">' + e.why + '</div></div>';
  }

  function drawSpec(spec) {
    var el = document.getElementById('sqlchart');
    if (!spec || !window.Plotly) { el.innerHTML = ''; return; }
    var layout = Object.assign({}, spec.layout, {
      autosize: true, height: 340,
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: Object.assign({ color: '#C6D5E8', size: 12 }, spec.layout.font || {})
    });
    Plotly.newPlot(el, spec.data, layout, PLOT_CONF).then(function (gd) { attachReset(el, gd); });
  }

  function autoChart(cols, rows) {
    if (cols.length !== 2 || rows.length < 2) return null;
    var nums = rows.filter(function (r) { return typeof r[1] === 'number'; });
    if (nums.length !== rows.length) return null;
    return { data: [{ type: 'bar', x: rows.map(function (r) { return String(r[0]); }), y: rows.map(function (r) { return r[1]; }), marker: { color: '#E88B1A' } }], layout: {} };
  }

  function runSql() {
    var ta = document.getElementById('sqlinput');
    var sql = (ta.value || '').trim();
    if (!sql) return;
    var tbl = document.getElementById('sqltable');
    var exp = document.getElementById('sqlexplain');
    if (!db) { primeDb().then(runSql, function () {}); return; }
    var t0 = performance.now(), res;
    try { res = db.exec(sql); } catch (err) {
      stat('SQL error: ' + err.message, true); tbl.innerHTML = ''; exp.innerHTML = ''; return;
    }
    var ms = Math.round(performance.now() - t0);
    if (!res.length) { stat('0 rows · ' + ms + ' ms'); tbl.innerHTML = ''; return; }
    var cols = res[0].columns, rows = res[0].values;
    stat(rows.length.toLocaleString() + ' rows · ' + ms + ' ms');
    tbl.innerHTML = table(cols, rows);
    var preset = null;
    if (lastPreset !== null && PRESETS[lastPreset] && PRESETS[lastPreset].sql.trim() === sql) preset = PRESETS[lastPreset];
    if (preset) { drawSpec(preset.spec); explain(preset); }
    else { drawSpec(autoChart(cols, rows)); exp.innerHTML = ''; }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var t = document.getElementById('st-tools');
    if (t && t.classList.contains('on')) primeDb();
  });
  window.addEventListener('hashchange', function () { if (location.hash === '#tools') primeDb(); });
})();

/* copy button on every code block */
(function () {
  function wire() {
    document.querySelectorAll('pre.code').forEach(function (pre) {
      if (pre.parentElement && pre.parentElement.classList.contains('codewrap')) return;
      var w = document.createElement('div'); w.className = 'codewrap';
      pre.parentNode.insertBefore(w, pre); w.appendChild(pre);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'copybtn'; b.textContent = 'Copy';
      function done(ok) { b.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { b.textContent = 'Copy'; }, 1400); }
      function fallback(t) {
        var ta = document.createElement('textarea');
        ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        ta.remove(); done(ok);
      }
      b.addEventListener('click', function () {
        var t = pre.innerText;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t).then(function () { done(true); }, function () { fallback(t); });
        } else { fallback(t); }
      });
      w.appendChild(b);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
})();

/* live SQL editor: mirror the textarea into a Prism-coloured layer */
(function () {
  function initEditor() {
    var ta = document.getElementById('sqlinput');
    var code = document.getElementById('hlcode');
    if (!ta || !code) return;
    var pre = code.parentElement;
    function sync() { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; }
    function paint() {
      code.textContent = ta.value + '\n';
      if (window.Prism) Prism.highlightElement(code);
      sync();
    }
    ta.addEventListener('input', paint);
    ta.addEventListener('scroll', sync);
    ta.addEventListener('keyup', sync);
    ta.addEventListener('change', paint);
    window.__paintSql = paint;
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initEditor);
  else initEditor();
})();

/* playground: reset the query to the one it opened with, copy the result table */
(function () {
  function init() {
    var ta = document.getElementById('sqlinput');
    if (!ta) return;
    var initial = ta.value;
    function flash(btn, txt) {
      if (!btn.dataset.label) btn.dataset.label = btn.innerHTML;
      btn.innerHTML = txt;
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.innerHTML = btn.dataset.label; }, 1500);
    }
    function copyText(text, btn) {
      function fallback() {
        var t = document.createElement('textarea');
        t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        t.remove(); flash(btn, ok ? 'Copied' : 'Copy failed');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { flash(btn, 'Copied'); }, fallback);
      } else { fallback(); }
    }
    document.addEventListener('click', function (e) {
      var r = e.target.closest('#sqlreset');
      if (r) {
        ta.value = initial;
        if (window.__paintSql) window.__paintSql();
        var st = document.getElementById('sqlstat');
        if (st) { st.textContent = ''; st.classList.remove('bad'); }
        ['sqltable', 'sqlchart', 'sqlexplain'].forEach(function (id) {
          var el = document.getElementById(id); if (el) el.innerHTML = '';
        });
        ta.focus();
        return;
      }
      var c = e.target.closest('#sqlcopy');
      if (c) {
        var tbl = document.querySelector('#sqltable table');
        if (!tbl) { flash(c, 'No results yet'); return; }
        var lines = [];
        Array.prototype.forEach.call(tbl.querySelectorAll('tr'), function (tr) {
          var cells = Array.prototype.map.call(tr.children, function (cell) {
            return (cell.innerText || '').replace(/\s+/g, ' ').trim();
          });
          lines.push(cells.join('\t'));
        });
        copyText(lines.join('\n'), c);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* the page rail folds away behind a small arrow so a full-screen dashboard has the
   whole width; the same arrow brings it back */
(function () {
  'use strict';
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    var nav = document.querySelector('.navbar');
    if (!nav) return;
    var b = document.createElement('button');
    b.id = 'navtoggle'; b.type = 'button';
    b.innerHTML = '\u2039';
    b.setAttribute('aria-label', 'hide the page rail');
    b.title = 'hide the page rail';
    b.addEventListener('click', function () {
      var off = document.body.classList.toggle('nav-off');
      b.innerHTML = off ? '\u203a' : '\u2039';
      b.setAttribute('aria-label', off ? 'show the page rail' : 'hide the page rail');
      b.title = off ? 'show the page rail' : 'hide the page rail';
      window.dispatchEvent(new Event('resize'));
    });
    document.body.appendChild(b);
  });
})();

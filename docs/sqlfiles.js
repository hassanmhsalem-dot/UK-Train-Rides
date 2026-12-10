/* The four pipeline files, runnable: a throwaway copy of the warehouse is
   built in the browser from the CSV, and every statement runs there. */
(function () {
  'use strict';
  var META = null, SQLJS = null, DB = null, BASE = null, CSVROWS = null, booted = null;
  var host = null, cur = 0;

  function vq(k) { return (window.__V && window.__V[k]) || '1'; }
  function gunzip(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      if (!window.DecompressionStream) throw new Error('this browser cannot unzip the database');
      return new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }).then(function (a) { return new Uint8Array(a); });
  }
  function lib() {
    if (window.initSqlJs) return window.initSqlJs({ locateFile: function (f) { return 'vendor/' + f; } });
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'vendor/sql-wasm.js?v=' + vq('wasmjs');
      s.onload = function () { window.initSqlJs({ locateFile: function (f) { return 'vendor/' + f; } }).then(res, rej); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  function boot() {
    if (booted) return booted;
    setStatus('loading the scratch copy of the warehouse…');
    booted = Promise.all([lib(), fetch('sqlfiles.json?v=' + vq('sqlfiles.json')).then(function (r) { return r.json(); })]).then(function (both) {
      SQLJS = both[0]; META = both[1];
      return gunzip('railway.sqlite.gz?v=' + vq('dbgz'));
    }).then(function (raw) {
      DB = new SQLJS.Database(raw);
      var res = DB.exec("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'stg_%' OR name LIKE 'clean_%' OR name LIKE 'dim_%' OR name LIKE 'fact_%')");
      var names = res.length ? res[0].values : [];
      names.forEach(function (row) { DB.exec('DROP TABLE IF EXISTS "' + row[0] + '"'); });
      BASE = DB.export();
      return gunzip('railway.csv.gz?v=' + vq('railway.csv.gz'));
    }).then(function (csv) {
      var text = new TextDecoder('utf-8').decode(csv);
      CSVROWS = text.split(/\r?\n/).filter(function (l) { return l.length; });
      CSVROWS.shift();
      render();
      setStatus('scratch copy ready: ' + names0() + ' tables of the shipped warehouse set aside, nothing else touched');
    }).catch(function (err) {
      booted = null;
      setStatus('could not prepare the scratch copy: ' + err.message, true);
    });
    return booted;
  }
  function names0() { return '6'; }

  function setStatus(t, bad) {
    var el = document.getElementById('sqf-status');
    if (!el) return;
    el.textContent = t;
    el.classList.toggle('bad', !!bad);
  }

  function counts() {
    function one(q) { try { var r = DB.exec(q); return r.length ? r[0].values[0][0] : 0; } catch (e) { return null; } }
    var stg = one('SELECT COUNT(*) FROM stg_railway_raw');
    var clean = one('SELECT COUNT(*) FROM clean_railway_journeys');
    var fact = one('SELECT COUNT(*) FROM fact_journeys');
    var rev = one('SELECT SUM(price) FROM fact_journeys');
    return { stg: stg, clean: clean, fact: fact, rev: rev };
  }
  function countsLine() {
    var c = counts(), bits = [];
    if (c.stg !== null) bits.push('staging ' + c.stg.toLocaleString());
    if (c.clean !== null) bits.push('clean ' + c.clean.toLocaleString());
    if (c.fact !== null) bits.push('fact ' + c.fact.toLocaleString() + (c.rev !== null ? ' · revenue ' + Number(c.rev).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''));
    return bits.length ? bits.join(' · ') : 'warehouse not built yet';
  }

  function tableHTML(cols, rows) {
    var head = cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('');
    var body = rows.slice(0, 200).map(function (r) {
      return '<tr>' + r.map(function (v) { return '<td>' + (v === null ? '<i>NULL</i>' : esc(String(v))) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="tblwrap"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      (rows.length > 200 ? '<div class="small-note">showing the first 200 of ' + rows.length.toLocaleString() + ' rows</div>' : '');
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function loadCsv(block) {
    var st;
    try { st = DB.prepare('INSERT INTO stg_railway_raw VALUES (' + new Array(18).fill('?').join(',') + ')'); }
    catch (e) { block.querySelector('.sqf-out').innerHTML = '<div class="small-note bad">the staging table does not exist yet: run statements 1 and 2 first.</div>'; return; }
    var n = 0;
    CSVROWS.forEach(function (line) {
      var f = line.split(',');
      if (f.length !== 18) return;
      st.run(f); n++;
    });
    st.free();
    block.querySelector('.sqf-out').innerHTML = '<div class="sqf-msg">' + n.toLocaleString() + ' rows loaded into <code>stg_railway_raw</code> from the same CSV the file imports.</div>';
    setStatus('BULK INSERT substituted: ' + n.toLocaleString() + ' rows loaded · ' + countsLine());
  }

  function selectionIn(block) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return null;
    var txt = String(sel).trim();
    if (!txt) return null;
    var pre = block.querySelector('pre.code');
    if (!pre || !sel.anchorNode || !pre.contains(sel.anchorNode)) return null;
    return txt;
  }

  function runStatement(block, item, silent) {
    var out = block.querySelector('.sqf-out');
    var stat = block.querySelector('.sqf-stat');
    if (item.sub && !item.run) { loadCsv(block); return true; }
    var picked = selectionIn(block);
    var sql = picked || item.run;
    var t0 = performance.now(), res;
    try { res = DB.exec(sql); }
    catch (err) {
      out.innerHTML = '<div class="small-note bad">' + esc(err.message) + '</div>';
      stat.textContent = 'error';
      block.classList.add('bad');
      return false;
    }
    var ms = Math.round(performance.now() - t0);
    block.classList.remove('bad');
    if (!res.length) {
      var changed = DB.getRowsModified();
      out.innerHTML = '<div class="sqf-msg">' + (changed ? changed.toLocaleString() + ' rows written' : 'done, nothing returned') + '</div>';
      stat.textContent = ms + ' ms';
    } else {
      out.innerHTML = tableHTML(res[0].columns, res[0].values);
      stat.textContent = (picked ? 'selection · ' : '') + res[0].values.length.toLocaleString() + ' rows · ' + ms + ' ms';
    }
    if (!silent) setStatus(countsLine());
    return true;
  }

  function runAll(fileIdx) {
    var f = META.files[fileIdx], i = 0;
    var blocks = host.querySelectorAll('.sqf[data-file="' + fileIdx + '"]');
    function step() {
      if (i >= f.stmts.length) { setStatus('all ' + f.stmts.length + ' statements ran in order · ' + countsLine()); return; }
      var item = f.stmts[i], block = blocks[i];
      runStatement(block, item, true);
      i++;
      setTimeout(step, 0);
    }
    setStatus('running ' + f.name + ' in order…');
    step();
  }

  function render() {
    host = document.getElementById('sqf');
    if (!host) return;
    var pills = META.files.map(function (f, i) {
      return '<button class="pill' + (i === cur ? ' on' : '') + '" type="button" data-f="' + i + '">' + esc(f.name.replace('.sql', '')) + '</button>';
    }).join('');
    host.innerHTML =
      '<div class="sqf-bar">' + pills +
      '<button class="pill" type="button" id="sqf-all">Run all in order</button>' +
      '<button class="pill" type="button" id="sqf-reset">Reset database</button>' +
      '<span class="sqf-status" id="sqf-status"></span></div>' +
      '<div class="sqf-files">' + META.files.map(function (f, i) { return fileHTML(f, i); }).join('') + '</div>';

    host.addEventListener('click', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.f !== undefined) {
        cur = +t.dataset.f;
        host.querySelectorAll('.sqf-bar .pill[data-f]').forEach(function (b) { b.classList.toggle('on', +b.dataset.f === cur); });
        host.querySelectorAll('.sqf-file').forEach(function (p, i) { p.classList.toggle('on', i === cur); });
        return;
      }
      if (t.id === 'sqf-all') { runAll(cur); return; }
      if (t.id === 'sqf-reset') {
        DB = new SQLJS.Database(BASE);
        host.querySelectorAll('.sqf').forEach(function (b) { b.querySelector('.sqf-out').innerHTML = ''; b.querySelector('.sqf-stat').textContent = ''; b.classList.remove('bad'); });
        setStatus('database reset: back to the empty scratch copy · ' + countsLine());
        return;
      }
      var run = t.closest ? t.closest('.sqf-run') : null;
      if (run) {
        var block = run.closest('.sqf');
        var f = META.files[+block.dataset.file], item = f.stmts[+block.dataset.i];
        runStatement(block, item);
      }
    });
    setStatus(countsLine());
    if (window.Prism) window.Prism.highlightAllUnder(host);
  }

  function fileHTML(f, i) {
    var blocks = f.stmts.map(function (it) {
      var badge = it.run ? '<span class="sqf-badge ok">runs here</span>' : '<span class="sqf-badge sub">site substitutes it</span>';
      var note = (it.sub || it.note) ? '<div class="sqf-note">' + esc(it.sub || it.note) + '</div>' : '';
      var written = (it.note && it.run) ? '<details class="sqf-orig"><summary>T-SQL as written</summary><pre class="code"><code class="language-sql">' + esc(it.sql) + '</code></pre></details>' : '';
      var shown = it.run || it.sql;
      return '<div class="sqf" data-file="' + i + '" data-i="' + (it.i - 1) + '">' +
        '<div class="sqf-head"><span class="sqf-n">' + it.i + '</span>' + badge +
        '<button class="pill sqf-run" type="button">Run</button><span class="sqf-stat"></span></div>' +
        note +
        '<pre class="code"><code class="language-sql">' + esc(shown) + '</code></pre>' + written +
        '<div class="sqf-out"></div></div>';
    }).join('');
    return '<div class="sqf-file' + (i === cur ? ' on' : '') + '">' +
      '<div class="sqf-title"><b>' + esc(f.name) + '</b> · ' + esc(f.title) + ' · ' + f.runs + ' of ' + f.total + ' statements run here</div>' +
      '<div class="small-note">' + esc(f.desc) + '</div>' + blocks + '</div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var pane = document.querySelector('.subpane[data-view="files"]');
    if (pane) { host = document.getElementById('sqf'); if (host) renderShell(); }
    document.addEventListener('click', function (e) {
      var p = e.target.closest && e.target.closest('[data-view="files"]');
      if (p || (e.target.dataset && e.target.dataset.view === 'files')) boot();
    });
    if (location.hash === '#tools') {
      var t = document.querySelector('.subpane[data-view="files"].on');
      if (t) boot();
    }
  });

  function renderShell() {
    if (!host || host.dataset.shell) return;
    host.dataset.shell = '1';
    host.innerHTML = '<div class="sqf-bar"><span class="sqf-status">open this tab to load the scratch copy</span></div>';
  }
})();

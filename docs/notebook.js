/* notebook.js - the team's clean_data.ipynb, rendered and run in the browser.
   The runtime (Pyodide + numpy + pandas + matplotlib) is vendored in vendor/pyodide
   and only downloaded when the Python tool is opened. The notebook cells come from
   notebook.json, built straight from the .ipynb, so the text is the file's text. */
(function () {
  'use strict';

  var INDEX = 'vendor/pyodide/';
  var py = null, booting = null, NB = null, root = null, statEl = null, busy = false;

  function vq(k) { return (window.__V && window.__V[k]) || '1'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---- the Python side: stdout/display capture, last-expression display, figures ---- */
  var SETUP = [
    'import os, sys, io, json, base64, ast, traceback, gzip, shutil',
    "os.chdir('/home/pyodide')",
    "if not os.path.exists('railway.csv'):",
    "    with gzip.open('railway.csv.gz', 'rb') as _fi, open('railway.csv', 'wb') as _fo:",
    '        shutil.copyfileobj(_fi, _fo)',
    'import tempfile',
    "os.environ['MPLCONFIGDIR'] = tempfile.gettempdir()",
    "os.environ['MPLBACKEND'] = 'Agg'",
    'import warnings',
    "warnings.filterwarnings('ignore', message='.*non-interactive.*')",
    'import matplotlib',
    "matplotlib.use('Agg')",
    'import matplotlib.font_manager as _fm',
    '_fm.fontManager',
    '_nb_out = []',
    'def display(*objs, **kw):',
    '    for _o in objs:',
    "        _h = getattr(_o, '_repr_html_', None)",
    '        if callable(_h):',
    '            try:',
    "                _nb_out.append({'t': 'html', 'v': _h()})",
    '                continue',
    '            except Exception:',
    '                pass',
    "        _nb_out.append({'t': 'text', 'v': repr(_o)})",
    'class _NBStream:',
    '    def __init__(self, tag):',
    '        self.tag = tag',
    '    def write(self, s):',
    '        s = str(s)',
    '        if not s:',
    '            return 0',
    "        if _nb_out and _nb_out[-1]['t'] == self.tag:",
    "            _nb_out[-1]['v'] += s",
    '        else:',
    "            _nb_out.append({'t': self.tag, 'v': s})",
    '        return len(s)',
    '    def flush(self):',
    '        pass',
    '    def isatty(self):',
    '        return False',
    '    def writelines(self, lines):',
    '        for _l in lines:',
    '            self.write(_l)',
    'def _instinct_run(code):',
    '    global _nb_out',
    '    _nb_out = []',
    '    _o, _e = sys.stdout, sys.stderr',
    '    sys.stdout = _NBStream("stream")',
    '    sys.stderr = _NBStream("stderr")',
    '    _err = None',
    '    try:',
    '        _tree = ast.parse(code, "<cell>", "exec")',
    '        _last = None',
    '        if _tree.body and isinstance(_tree.body[-1], ast.Expr):',
    '            _last = ast.Expression(_tree.body[-1].value)',
    '            _tree.body = _tree.body[:-1]',
    '        exec(compile(_tree, "<cell>", "exec"), globals())',
    '        if _last is not None:',
    '            _val = eval(compile(_last, "<cell>", "eval"), globals())',
    '            if _val is not None:',
    '                display(_val)',
    '    except BaseException as _exc:',
    '        _tb = _exc.__traceback__',
    '        if _tb is not None:',
    '            _tb = _tb.tb_next',
    '        _err = "".join(traceback.format_exception(type(_exc), _exc, _tb))',
    '    finally:',
    '        sys.stdout = _o',
    '        sys.stderr = _e',
    '    _figs = []',
    '    try:',
    "        if 'matplotlib.pyplot' in sys.modules:",
    '            import matplotlib.pyplot as _plt',
    '            for _n in _plt.get_fignums():',
    '                _b = io.BytesIO()',
    '                _plt.figure(_n).savefig(_b, format="png", dpi=110, bbox_inches="tight")',
    '                _figs.append(base64.b64encode(_b.getvalue()).decode())',
    '            _plt.close("all")',
    '    except Exception:',
    '        pass',
    '    return json.dumps({"out": _nb_out, "err": _err, "figs": _figs})'
  ].join('\n');

  function setStat(txt, bad) {
    if (!statEl) return;
    statEl.textContent = txt;
    statEl.classList.toggle('bad', !!bad);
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

  function ensure() {
    if (booting) return booting;
    var t0 = Date.now();
    setStat('starting the Python runtime (30 MB, once)…');
    booting = loadScript(INDEX + 'pyodide.js').then(function () {
      return loadPyodide({ indexURL: INDEX });
    }).then(function (p) {
      py = p;
      setStat('loading numpy, pandas, matplotlib (16 MB, once)…');
      return py.loadPackage(['numpy', 'pandas', 'matplotlib'], {
        messageCallback: function (m) { if (m && /Load|Download|load/.test(m)) setStat(m); }
      });
    }).then(function () {
      setStat('unpacking the dataset (railway.csv)…');
      return fetch('railway.csv.gz?v=' + vq('csvgz')).then(function (r) {
        if (!r.ok) throw new Error('railway.csv.gz HTTP ' + r.status);
        return r.arrayBuffer();
      });
    }).then(function (buf) {
      py.FS.writeFile('/home/pyodide/railway.csv.gz', new Uint8Array(buf));
      setStat('preparing the environment…');
      return py.runPythonAsync(SETUP);
    }).then(function () {
      var secs = ((Date.now() - t0) / 1000).toFixed(1);
      var v = py.runPython("sys.version.split()[0] + ' · pandas ' + __import__('pandas').__version__");
      setStat('Python ' + v + ' · ready in ' + secs + ' s');
      document.querySelectorAll('.nbrun').forEach(function (b) { b.disabled = false; });
      var ra = document.getElementById('nbrunall');
      if (ra) ra.disabled = false;
    }).catch(function (err) {
      setStat('Python could not start: ' + err, true);
      booting = null;
      throw err;
    });
    return booting;
  }

  /* ---- cell rendering ---- */
  function outHtml(list, saved) {
    var h = [];
    (list || []).forEach(function (o) {
      if (o.t === 'png') {
        h.push(o.src ? '<img class="nbimg" alt="chart output" loading="lazy" src="' + o.src + '">'
                     : '<img class="nbimg" alt="chart output" src="data:image/png;base64,' + o.v + '">');
      } else if (o.t === 'html') {
        h.push('<div class="nbhtml">' + o.v + '</div>');
      } else if (o.t === 'stderr') {
        h.push('<pre class="nbstderr">' + esc(o.v) + '</pre>');
      } else if (o.t === 'error') {
        h.push('<pre class="nberr">' + esc(o.v) + '</pre>');
      } else {
        h.push('<pre class="nbtext">' + esc(o.v) + '</pre>');
      }
    });
    return h.join('');
  }

  function savedBlock(c) {
    if (!c.out || !c.out.length) return '';
    return '<div class="nbsaved"><div class="nbsavedtag">saved output in clean_data.ipynb</div>' +
      outHtml(c.out) + '</div>';
  }

  function cellHtml(c) {
    if (c.type === 'markdown') {
      return '<div class="nbcell md"><div class="nbprompt"></div>' +
        '<div class="nbmain nbmd">' + (c.html || '') + '</div></div>';
    }
    var n = c.exec == null ? ' ' : c.exec;
    return '<div class="nbcell code">' +
      '<div class="nbprompt">In&nbsp;[' + n + ']</div>' +
      '<div class="nbmain">' +
      '<div class="editor nbeditor">' +
      '<pre class="hl" aria-hidden="true"><code class="language-python"></code></pre>' +
      '<textarea class="nbta" spellcheck="false" dir="ltr" autocomplete="off" autocapitalize="off"></textarea>' +
      '</div>' +
      '<div class="nbbar">' +
      '<button class="pill nbrun" type="button" disabled>\u25b6 Run</button>' +
      '<button class="pill nbreset" type="button" title="Put the notebook code back \u00b7 \u0631\u062c\u0651\u0639 \u0627\u0644\u0643\u0648\u062f \u0627\u0644\u0623\u0635\u0644\u064a">\u21ba Original</button>' +
      '<button class="pill nbcopy" type="button" title="Copy this cell \u00b7 \u0627\u0646\u0633\u062e \u0627\u0644\u062e\u0644\u064a\u0629">\u29c9 Copy</button>' +
      '<span class="nbmeta"></span>' +
      '</div>' +
      '<div class="nbout">' + savedBlock(c) + '</div>' +
      '</div></div>';
  }

  function wire(el, cell) {
    el._cell = cell;
    if (cell.type !== 'code') return;
    var ta = el.querySelector('textarea');
    var code = el.querySelector('pre.hl code');
    ta.value = cell.src || '';
    function paint() {
      code.textContent = ta.value + '\n';
      if (window.Prism) Prism.highlightElement(code);
      ta.style.height = '0px';
      var pre = code.parentElement;
      ta.style.height = Math.max(pre.scrollHeight, 44) + 2 + 'px';
      el._w = pre.clientWidth;
    }
    el._paint = paint;
    el._w = 0;
    var rb = el.querySelector('.nbrun');
    if (rb) rb.disabled = !py;
    ta.addEventListener('input', paint);
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        var s = ta.selectionStart, t = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(t);
        ta.selectionStart = ta.selectionEnd = s + 4;
        paint();
      }
    });
    paint();
  }

  function build() {
    var html = NB.cells.map(cellHtml).join('');
    root.innerHTML = '<div class="nbcells">' + html + '</div>';
    var els = root.querySelectorAll('.nbcell');
    for (var i = 0; i < els.length; i++) wire(els[i], NB.cells[i]);
  }

  function addCell(type) {
    var box = root.querySelector('.nbcells');
    var c = { type: type || 'code', src: '', exec: null };
    var wrap = document.createElement('div');
    wrap.innerHTML = cellHtml(c);
    var el = wrap.firstChild;
    box.appendChild(el);
    wire(el, c);
    if (el.querySelector('textarea')) el.querySelector('textarea').focus();
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function runCell(el) {
    var ta = el.querySelector('textarea');
    var out = el.querySelector('.nbout');
    var meta = el.querySelector('.nbmeta');
    var t0 = performance.now();
    el.classList.remove('err');
    out.innerHTML = '<div class="nbwait">running…</div>';
    meta.textContent = '';
    py.globals.set('__instinct_cell__', ta.value);
    return py.runPythonAsync('_instinct_run(__instinct_cell__)').then(function (res) {
      var d = JSON.parse(res);
      out.innerHTML = outHtml(d.out) +
        (d.figs || []).map(function (b) {
          return '<img class="nbimg" alt="chart output" src="data:image/png;base64,' + b + '">';
        }).join('') +
        (d.err ? '<pre class="nberr">' + esc(d.err) + '</pre>' : '');
      meta.textContent = Math.round(performance.now() - t0) + ' ms';
      el.classList.toggle('err', !!d.err);
      return !d.err;
    }).catch(function (err) {
      out.innerHTML = '<pre class="nberr">' + esc(err) + '</pre>';
      return false;
    });
  }

  function copyText(text, btn) {
    function flash(ok) {
      if (!btn.dataset.label) btn.dataset.label = btn.innerHTML;
      btn.innerHTML = ok ? 'Copied' : 'Copy failed';
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.innerHTML = btn.dataset.label; }, 1400);
    }
    function fallback() {
      var t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove(); flash(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash(true); }, fallback);
    } else { fallback(); }
  }

  function onClick(e) {
    var cell = e.target.closest('.nbcell');
    if (!cell || !root.contains(cell)) return;
    if (e.target.closest('.nbrun')) {
      if (busy || !py) return;
      busy = true;
      runCell(cell).then(function () { busy = false; });
      return;
    }
    if (e.target.closest('.nbreset')) {
      var ta = cell.querySelector('textarea');
      ta.value = (cell._cell.src || '');
      cell._paint();
      cell.querySelector('.nbout').innerHTML = savedBlock(cell._cell);
      cell.querySelector('.nbmeta').textContent = '';
      cell.classList.remove('err');
      return;
    }
    if (e.target.closest('.nbcopy')) {
      copyText(cell.querySelector('textarea').value, e.target.closest('.nbcopy'));
      return;
    }
  }

  function toolbarClick(e) {
    if (!root || !NB) return;
    if (e.target.closest('#nbrunall')) { runAll(); return; }
    if (e.target.closest('#nbadd')) { addCell('code'); return; }
    if (e.target.closest('#nbresetall')) {
      root.querySelectorAll('.nbcell.code').forEach(function (el) {
        el.querySelector('textarea').value = el._cell.src || '';
        el._paint();
        el.querySelector('.nbout').innerHTML = savedBlock(el._cell);
        el.querySelector('.nbmeta').textContent = '';
        el.classList.remove('err');
      });
    }
  }

  function runAll() {
    if (busy || !py) return;
    var cells = Array.prototype.slice.call(root.querySelectorAll('.nbcell.code'));
    var btn = document.getElementById('nbrunall');
    busy = true;
    if (btn) btn.disabled = true;
    var i = 0;
    function step() {
      if (i >= cells.length) {
        busy = false;
        if (btn) btn.disabled = false;
        setStat('all cells ran \u00b7 ' + cells.length + ' code cells');
        return;
      }
      var el = cells[i++];
      setStat('running cell ' + i + ' of ' + cells.length + '…');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      runCell(el).then(function (ok) {
        if (!ok) {
          busy = false;
          if (btn) btn.disabled = false;
          setStat('stopped at cell ' + i + ': it raised an error', true);
          return;
        }
        step();
      });
    }
    step();
  }

  function prime() {
    if (!root || !NB) return;
    if (window.__nbBooting) return;
    window.__nbBooting = true;
    ensure().catch(function () { window.__nbBooting = false; });
  }
  window.__primePy = prime;

  function init() {
    root = document.getElementById('nbroot');
    if (!root) return;
    statEl = document.getElementById('nbstat');
    root.addEventListener('click', onClick);
    document.addEventListener('click', toolbarClick);

    fetch('notebook.json?v=' + vq('notebook')).then(function (r) {
      if (!r.ok) throw new Error('notebook.json HTTP ' + r.status);
      return r.json();
    }).then(function (doc) {
      NB = doc;
      build();
      var meta = document.getElementById('nbmeta');
      if (meta) {
        meta.textContent = doc.meta.code_cells + ' code cells and ' + doc.meta.md_cells +
          ' text cells, straight from clean_data.ipynb (sha256 ' + doc.meta.sha256.slice(0, 12) + '…). ' +
          'Same cells, same order, same text.';
      }
      var pc = document.getElementById('pycode');
      if (pc && window.Prism) Prism.highlightAllUnder(pc);
      var st = document.getElementById('st-tools');
      if (st && st.classList.contains('on')) prime();
    }).catch(function (err) {
      root.innerHTML = '<div class="err">could not load the notebook: ' + esc(err) + '</div>';
    });
    /* the cells are built while the Tools station is still hidden, so measure
       again as soon as they get a real width */
    function repaint() {
      root.querySelectorAll('.nbcell.code').forEach(function (el) {
        var pre = el.querySelector('pre.hl');
        if (pre && pre.clientWidth && pre.clientWidth !== el._w) el._paint();
      });
    }
    if (window.ResizeObserver) new ResizeObserver(repaint).observe(root);
    window.addEventListener('resize', function () {
      clearTimeout(window.__nbResize);
      window.__nbResize = setTimeout(function () {
        root.querySelectorAll('.nbcell.code').forEach(function (el) { if (el._paint) el._paint(); });
      }, 150);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* Dashboard viewers: each tool's own window around the real page images,
   plus the Power BI model and its measures, read from the .pbix itself. */
(function () {
  'use strict';
  var MODEL = null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function vq(k) { return (window.__V && window.__V[k]) || '1'; }
  function modelData() {
    if (!MODEL) MODEL = fetch('pbimodel.json?v=' + vq('pbimodel.json')).then(function (r) { return r.json(); });
    return MODEL;
  }

  var PAD = 34, HEAD = 26, ROW = 15;

  function boxSize(t) {
    var cols = t.columns.length || 0;
    return { w: Math.max(t.w || 200, 190), h: Math.max(HEAD + cols * ROW + 14, 64) };
  }

  function buildModel(panel) {
    if (panel.dataset.built) return;
    panel.dataset.built = '1';
    panel.innerHTML = '<div class="small-note">reading the model from the file…</div>';
    modelData().then(function (d) {
      var ts = d.tables.map(function (t) {
        var s = boxSize(t);
        return { t: t, w: s.w, h: s.h };
      });
      var minX = Math.min.apply(null, ts.map(function (x) { return x.t.x || 0; }));
      var minY = Math.min.apply(null, ts.map(function (x) { return x.t.y || 0; }));
      ts.forEach(function (x) {
        x.X = (x.t.x || 0) - minX + PAD;
        x.Y = (x.t.y || 0) - minY + PAD;
      });
      var W = Math.ceil(Math.max.apply(null, ts.map(function (x) { return x.X + x.w; })) + PAD);
      var H = Math.ceil(Math.max.apply(null, ts.map(function (x) { return x.Y + x.h; })) + PAD);
      var byName = {};
      ts.forEach(function (x) { byName[x.t.name] = x; });

      function colY(x, col) {
        var i = x.t.columns.indexOf(col);
        if (i < 0) return x.Y + x.h / 2;
        return x.Y + HEAD + i * ROW + ROW / 2;
      }

      var svg = ['<svg class="modelmap" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The data model of the Power BI file">'];
      svg.push('<defs>'
        + '<marker id="manyend" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto" markerUnits="userSpaceOnUse">'
        + '<path d="M10,6 L2,1 M10,6 L2,6 M10,6 L2,11" fill="none" stroke="#E88B1A" stroke-width="1.4"/></marker>'
        + '<marker id="oneend" markerWidth="12" markerHeight="12" refX="2" refY="6" orient="auto" markerUnits="userSpaceOnUse">'
        + '<path d="M3,1 L3,11" fill="none" stroke="#E88B1A" stroke-width="1.6"/></marker>'
        + '</defs>');

      // relationships first, so the boxes sit on top of the lines
      (d.relationships || []).forEach(function (r) {
        var F = byName[r.from], T = byName[r.to];
        if (!F || !T) return;
        var fy = colY(F, r.fromCol), ty = colY(T, r.toCol), fx, tx;
        if (F.X + F.w <= T.X) { fx = F.X + F.w; tx = T.X; }
        else if (T.X + T.w <= F.X) { fx = F.X; tx = T.X + T.w; }
        else { fx = F.X + F.w; tx = T.X + T.w; }
        var dx = Math.max(30, Math.abs(tx - fx) / 2.2);
        var dirSign = tx > fx ? 1 : -1;
        var path = 'M' + fx + ',' + fy + ' C' + (fx + dx * dirSign) + ',' + fy + ' ' + (tx - dx * dirSign) + ',' + ty + ' ' + tx + ',' + ty;
        var startMany = r.fromCard === 'many';
        var stroke = r.active ? '#E88B1A' : '#7C8FA8';
        var dash = r.active ? '' : ' stroke-dasharray="6 4"';
        svg.push('<path d="' + path + '" fill="none" stroke="' + stroke + '" stroke-width="1.6"' + dash
          + ' marker-start="url(#' + (startMany ? 'manyend' : 'oneend') + ')"'
          + ' marker-end="url(#' + (startMany ? 'oneend' : 'manyend') + ')">'
          + '<title>' + esc(r.from + '[' + r.fromCol + '] ' + r.fromCard + ' to ' + r.to + '[' + r.toCol + '] ' + r.toCard
            + ', ' + r.direction + ' direction, ' + (r.active ? 'active' : 'inactive')) + '</title></path>');
      });

      ts.forEach(function (x) {
        svg.push('<g class="mtab' + (x.t.name === 'Fact_Rides' ? ' fact' : '') + '">');
        svg.push('<rect x="' + x.X + '" y="' + x.Y + '" width="' + x.w + '" height="' + x.h + '" rx="8" fill="rgba(255,255,255,.035)" stroke="rgba(232,139,26,.45)"/>');
        svg.push('<rect x="' + x.X + '" y="' + x.Y + '" width="' + x.w + '" height="' + HEAD + '" rx="8" fill="rgba(232,139,26,.16)"/>');
        svg.push('<text x="' + (x.X + 10) + '" y="' + (x.Y + 17) + '" font-size="12.5" font-weight="700" fill="#F3E3CB">' + esc(x.t.name) + '</text>');
        if (!x.t.columns.length) {
          svg.push('<text x="' + (x.X + 10) + '" y="' + (x.Y + HEAD + 20) + '" font-size="11" fill="#8FA6C4">measures only</text>');
        }
        x.t.columns.forEach(function (c, i) {
          var y = x.Y + HEAD + i * ROW + 11;
          var label = c.length > 24 ? c.slice(0, 23) + '…' : c;
          svg.push('<text x="' + (x.X + 10) + '" y="' + y + '" font-size="11" fill="#C6D5E8">' + esc(label) + '</text>');
        });
        svg.push('</g>');
      });
      svg.push('</svg>');

      var rels = d.relationships || [];
      var act = rels.filter(function (r) { return r.active; }).length;
      var cols = d.tables.reduce(function (a, t) { return a + t.columns.length; }, 0);
      panel.innerHTML =
        '<div class="modelhead"><b>' + d.tables.length + ' tables, ' + rels.length + ' relationships</b>'
        + ' <span class="small-note">' + cols + ' columns · ' + act + ' active, ' + (rels.length - act) + ' inactive · all many-to-one, one direction</span></div>'
        + '<div class="modelscroll">' + svg.join('') + '</div>'
        + '<div class="small-note">Solid orange is an active relationship, grey dashed is inactive. Hover a line for the columns it joins.</div>';
    }).catch(function (e) {
      panel.innerHTML = '<div class="small-note bad">could not read the model: ' + esc(e.message) + '</div>';
    });
  }

  function buildMeasures(panel) {
    if (panel.dataset.built) return;
    panel.dataset.built = '1';
    modelData().then(function (d) {
      var groups = {};
      d.measures.forEach(function (m) { (groups[m.table] = groups[m.table] || []).push(m); });
      var order = Object.keys(groups);
      var html = '<div class="modelhead"><b>' + d.measures.length + ' measures</b> <span class="small-note">grouped by the table they sit on, exactly as written in the file</span></div>';
      order.forEach(function (tbl) {
        html += '<div class="measgroup"><div class="measgroup-h">' + esc(tbl) + ' <span class="small-note">' + groups[tbl].length + '</span></div>';
        groups[tbl].forEach(function (m) {
          html += '<div class="meas"><div class="meas-h"><b>' + esc(m.name) + '</b>'
            + (m.pages && m.pages.length ? '<span class="meas-tags">' + m.pages.map(function (p) { return '<span class="meas-tag">' + esc(p.trim()) + '</span>'; }).join('') + '</span>' : '')
            + '</div><pre class="code"><code class="language-sql">' + esc(m.expr) + '</code></pre></div>';
        });
        html += '</div>';
      });
      panel.innerHTML = html;
      if (window.Prism) window.Prism.highlightAllUnder(panel);
    }).catch(function (e) {
      panel.innerHTML = '<div class="small-note bad">could not read the measures: ' + esc(e.message) + '</div>';
    });
  }

  function setup(v) {
    var tabs = [].slice.call(v.querySelectorAll('.dview-tab'));
    var img = v.querySelector('.dview-img');
    var cap = v.querySelector('.dview-cap');
    var cnt = v.querySelector('.dview-count b');
    var stage = v.querySelector('.dview-stage');
    var panels = [].slice.call(v.querySelectorAll('.dview-panel'));
    var i = 0, fit = true, scale = 1;

    function applyZoom() {
      var target = (tabs[i] && tabs[i].getAttribute('data-kind') !== 'img') ? panels.filter(function (p) { return !p.hidden; })[0] : img;
      if (fit) {
        img.style.width = ''; img.style.maxWidth = '100%';
        if (stage) stage.style.overflow = 'hidden';
      } else {
        if (tabs[i] && tabs[i].getAttribute('data-kind') !== 'img') {
          var svg = v.querySelector('.modelmap');
          if (svg) { svg.style.width = Math.round(svg.viewBox.baseVal.width * scale) + 'px'; svg.style.maxWidth = 'none'; }
          if (stage) stage.style.overflow = 'auto';
          return;
        }
        img.style.maxWidth = 'none';
        img.style.width = Math.round((img.naturalWidth || 1200) * scale) + 'px';
        if (stage) stage.style.overflow = 'auto';
      }
    }

    function show(n) {
      if (!tabs.length) return;
      i = (n + tabs.length) % tabs.length;
      var t = tabs[i];
      var kind = t.getAttribute('data-kind') || 'img';
      tabs.forEach(function (x, k) { x.classList.toggle('on', k === i); });
      if (cnt) cnt.textContent = String(i + 1);
      fit = true; scale = 1;
      if (stage) stage.scrollLeft = 0;
      if (kind === 'img') {
        img.hidden = false;
        panels.forEach(function (p) { p.hidden = true; });
        img.src = t.getAttribute('data-img');
        img.alt = t.getAttribute('data-name');
        if (cap) cap.textContent = t.getAttribute('data-cap');
        applyZoom();
      } else {
        img.hidden = true;
        panels.forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== kind; });
        var panel = panels.filter(function (p) { return p.getAttribute('data-panel') === kind; })[0];
        if (panel) {
          if (kind === 'model') buildModel(panel);
          if (kind === 'measures') buildMeasures(panel);
          if (kind === 'live' && window.PBILive) window.PBILive.build(panel);
          if (kind === 'tblive' && window.TBLive) window.TBLive.build(panel);
          if (kind === 'xllive' && window.XLLive) window.XLLive.build(panel);
        }
        if (cap) cap.textContent = t.getAttribute('data-cap');
        applyZoom();
        /* a live view is a screenful: put its top at the top of the window, and do it
           again once the panel has finished building and has its real height */
        var bringToTop = function () {
          try { v.scrollIntoView({ block: 'start' }); } catch (e) { }
          window.dispatchEvent(new Event('resize'));
        };
        setTimeout(bringToTop, 120);
        setTimeout(bringToTop, 1200);
        setTimeout(bringToTop, 2600);
      }
    }
    v._nav = function (step) { show(i + step); };

    v.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.dview-tab') : null;
      if (t) { show(tabs.indexOf(t)); return; }
      var b = e.target.closest ? e.target.closest('.dview-btn') : null;
      if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'in') { fit = false; scale = Math.min(3, scale + 0.25); applyZoom(); }
      else if (a === 'out') { fit = false; scale = Math.max(0.35, scale - 0.25); applyZoom(); }
      else if (a === 'fit') { fit = true; scale = 1; var svg = v.querySelector('.modelmap'); if (svg) { svg.style.width = ''; svg.style.maxWidth = ''; } applyZoom(); }
      else if (a === 'full') {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (v.requestFullscreen) v.requestFullscreen();
        else if (v.webkitRequestFullscreen) v.webkitRequestFullscreen();
        /* the live panels refit on resize; the fullscreen transition does not always
           deliver fullscreenchange, so ask them to measure again once it has landed */
        setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 350);
        setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 900);
      }
    });
    img.addEventListener('load', applyZoom);
    /* the image pages are gone, so the first tab (the Live view) is what opens */
    show(0);
    v.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); v._nav(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); v._nav(-1); }
    });
  }

  function visible(v) { return v.offsetParent !== null; }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var vs = [].slice.call(document.querySelectorAll('.dview')).filter(visible);
    if (!vs.length) return;
    var active = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.dview') : null;
    var v = (active && vs.indexOf(active) >= 0) ? active : vs[0];
    if (!v._nav) return;
    e.preventDefault();
    v._nav(e.key === 'ArrowRight' ? 1 : -1);
  });

  function init() { document.querySelectorAll('.dview').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* UK National Rail dashboard - SVG chart renderers.
   Geometry, colours, fonts and number formats come from the chart parts in the
   workbook (xl/charts/chart1..7.xml) and from xl/styles.xml. */
(function (root) {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var E = root.UKRailEngine;

  var FONT = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';
  var C = {
    bg: '#24397d', border: '#4e74bc', grid: '#33508f',
    axisText: '#bfd3f2', title: '#ffffff'
  };
  var PT = 96 / 72; // pt -> px at 96 dpi

  function el(name, attrs, parent) {
    var n = document.createElementNS(SVGNS, name);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function txt(parent, x, y, str, o) {
    o = o || {};
    var t = el('text', {
      x: x, y: y,
      'font-family': FONT,
      'font-size': (o.size || 12) + 'px',
      'font-weight': o.weight || 400,
      fill: o.fill || C.axisText,
      'text-anchor': o.anchor || 'start',
      'dominant-baseline': o.baseline || 'middle'
    }, parent);
    if (o.rotate) t.setAttribute('transform', 'rotate(' + o.rotate + ' ' + x + ' ' + y + ')');
    t.textContent = str;
    return t;
  }

  var measureSvg = null;
  function textWidth(s, size, weight) {
    return String(s).length * size * (weight >= 600 ? 0.55 : 0.5);
  }
  function measure(svg, s, size, weight) {
    try {
      if (!measureSvg) {
        measureSvg = document.createElementNS(SVGNS, 'svg');
        measureSvg.setAttribute('width', 10); measureSvg.setAttribute('height', 10);
        measureSvg.style.position = 'absolute'; measureSvg.style.visibility = 'hidden';
        measureSvg.style.left = '-1000px'; measureSvg.style.top = '0';
        document.body.appendChild(measureSvg);
      }
      var t = el('text', { x: 0, y: 0, 'font-family': FONT, 'font-size': size + 'px', 'font-weight': weight || 400 }, measureSvg);
      t.textContent = s;
      var w = t.getBBox().width;
      measureSvg.removeChild(t);
      return w;
    } catch (e) { return textWidth(s, size, weight); }
  }

  /* ---------- axis helpers ---------- */
  function niceStep(max, target) {
    var raw = max / (target || 6.5);
    var pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var cands = [1, 2, 2.5, 5, 10], i;
    for (i = 0; i < cands.length; i++) if (cands[i] * pow >= raw) return cands[i] * pow;
    return 10 * pow;
  }

  function ticksFor(axis, maxValue) {
    var min = axis.min === undefined ? 0 : axis.min;
    if (axis.max !== undefined) {
      var unit = axis.unit || niceStep(axis.max - min);
      var out = [];
      for (var v = min; v <= axis.max + 1e-9; v += unit) out.push(Math.round(v * 1e6) / 1e6);
      return { ticks: out, min: min, max: axis.max, unit: unit };
    }
    var m = maxValue > 0 ? maxValue * 1.05 : 1;
    var u = axis.unit || niceStep(m, 8);
    var top = Math.ceil(m / u - 1e-9) * u;
    var ticks = [];
    for (var x = min; x <= top + 1e-9; x += u) ticks.push(Math.round(x * 1e6) / 1e6);
    return { ticks: ticks, min: min, max: top, unit: u };
  }

  /* ---------- cartesian frame ---------- */
  function frame(svg, cfg, w, h, extra) {
    extra = extra || {};
    var titleH = cfg.title ? 18.67 * 1.3 : 0;
    var legendTop = cfg.legend === 'top' ? 16 : 0;
    var legendBottom = cfg.legend === 'bottom' ? 30 : 0;
    var legendRight = cfg.legend === 'right' ? (cfg.legendWidth || 96) : 0;
    var catLabelH = extra.catLabelH || 0;
    var catTitleH = cfg.catTitle ? 16 : 0;
    var valTitleW = cfg.valTitle ? 13 : 0;

    var pad = { top: 0, right: 0, bottom: 0, left: 0 };
    pad.top = h * 0.02 + titleH + legendTop + (cfg.legend === 'top' ? 8 : 4);
    pad.right = 10 + legendRight;
    if (extra.sideAxis === 'left') {
      pad.left = (extra.valLabelW || 0) + 10 + (cfg.valTitle ? 18 : 0) + (extra.extraLeft || 0);
      pad.bottom = catLabelH + 6 + catTitleH + legendBottom + 6;
    } else {
      pad.left = (extra.catLabelW || 0) + 10 + valTitleW;
      pad.bottom = 22 + catTitleH + legendBottom + 8;
    }
    var plot = { x: pad.left, y: pad.top,
                 w: Math.max(20, w - pad.left - pad.right),
                 h: Math.max(20, h - pad.top - pad.bottom) };
    return { plot: plot, titleH: titleH };
  }

  function drawValAxis(svg, cfg, fr, ax, fmt, showGrid) {
    var p = fr.plot;
    ax.ticks.forEach(function (t) {
      var y = p.y + p.h * (1 - (t - ax.min) / (ax.max - ax.min));
      if (showGrid) {
        el('line', { x1: p.x, x2: p.x + p.w, y1: y, y2: y, stroke: C.grid, 'stroke-width': 0.67 }, svg);
      }
      txt(svg, p.x - 5, y, E.format(t, fmt), { size: cfg.valAxisSize || 12, anchor: 'end' });
    });
    el('line', { x1: p.x, x2: p.x + p.w, y1: p.y + p.h, y2: p.y + p.h, stroke: C.border, 'stroke-width': 0.67 }, svg);
    if (cfg.valTitle) {
      var ty = p.y + p.h / 2;
      txt(svg, 9, ty, cfg.valTitle, { size: 10.67, anchor: 'middle', rotate: -90 });
    }
  }

  function drawCatLabels(svg, cfg, fr, cats, mode) {
    var p = fr.plot, n = cats.length, span = (mode === 'h' ? p.h : p.w) / n;
    cats.forEach(function (c, i) {
      if (mode === 'h') {
        var y = p.y + span * (i + 0.5);
        txt(svg, p.x - 5, y, c, { size: cfg.catAxisSize || 12, anchor: 'end' });
      } else {
        var x = p.x + span * (i + 0.5);
        if (cfg.catRotate) {
          txt(svg, x - 2, p.y + p.h + 4, c, { size: cfg.catAxisSize || 12, anchor: 'end', baseline: 'hanging', rotate: cfg.catRotate });
        } else {
          txt(svg, x, p.y + p.h + 9, c, { size: cfg.catAxisSize || 12, anchor: 'middle' });
        }
      }
    });
  }

  function legendItems(svg, cfg, w, h, fr) {
    var items = cfg.legendItems || [];
    if (!items.length) return;
    var size = 12, gap = 14, sw = 9;
    var widths = items.map(function (it) { return sw + 4 + textWidth(it.name, size, 400); });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (items.length - 1);
    var x, y;
    if (cfg.legend === 'top') { x = (w - total) / 2; y = h * 0.02 + fr.titleH + 8; }
    else if (cfg.legend === 'bottom') { x = (w - total) / 2; y = h - 15; }
    else { x = w - total - 6; y = fr.plot.y + 10; }
    items.forEach(function (it, i) {
      var ix = x;
      if (it.kind === 'line') {
        el('line', { x1: ix, x2: ix + sw, y1: y, y2: y, stroke: it.color, 'stroke-width': 2 }, svg);
      } else {
        el('rect', { x: ix, y: y - sw / 2, width: sw, height: sw, fill: it.color }, svg);
      }
      txt(svg, ix + sw + 4, y, it.name, { size: size, anchor: 'start' });
      x += widths[i] + gap;
    });
  }

  /* ---------- series drawing ---------- */
  function barPath(svg, x, y, w, h, color, radius) {
    if (w <= 0 || h <= 0) return;
    el('rect', { x: x, y: y, width: w, height: h, fill: color, rx: radius || 0 }, svg);
  }

  function drawLabels(svg, pts, cfg) {
    var lab = cfg.label || {};
    if (!lab.fmt) return;
    pts.forEach(function (pt) {
      if (pt.value === null || pt.value === undefined) return;
      if (lab.skipZero && pt.value === 0) return;
      var s = E.format(pt.value, lab.fmt);
      if (s === '') return;
      var anchor = 'middle', bx = pt.x, by = pt.y;
      /* outEnd/inEnd are the horizontal-bar convention (label past the bar's end). On a
         vertical column chart the same setting means above or inside the top of the
         column, still centred on it, so the label never drifts off its column. */
      var vertical = cfg.dir !== 'h';
      if (lab.pos === 'outEnd') {
        if (vertical) { anchor = 'middle'; by = pt.y - 7; }
        else { anchor = 'start'; bx = pt.x + 4; }
      } else if (lab.pos === 'inEnd') {
        if (vertical) { anchor = 'middle'; by = pt.y + 13; }
        else { anchor = 'end'; bx = pt.x - 4; }
      }
      else if (lab.pos === 'r') { anchor = 'start'; bx = pt.x + 6; }
      else if (lab.pos === 'l') { anchor = 'end'; bx = pt.x - 6; }
      else if (lab.pos === 't') { by = pt.y - 7; }
      else if (lab.pos === 'b') { by = pt.y + 8; }
      txt(svg, bx, by, s, { size: lab.size || 12, weight: lab.weight || 400, fill: lab.color || C.axisText, anchor: anchor });
    });
  }

  function pointSeries(svg, cfg, fr, ax, i, values) {
    var p = fr.plot, n = values.length, span = p.w / n;
    var yOf = function (v) { return p.y + p.h * (1 - (v - ax.min) / (ax.max - ax.min)); };
    var pts = values.map(function (v, k) { return { x: p.x + span * (k + 0.5), y: yOf(v), value: v }; });

    if (cfg.kind === 'area') {
      var d = 'M' + pts[0].x + ',' + (p.y + p.h);
      pts.forEach(function (pt) { d += 'L' + pt.x + ',' + pt.y; });
      d += 'L' + pts[pts.length - 1].x + ',' + (p.y + p.h) + 'Z';
      el('path', { d: d, fill: cfg.fill, 'fill-opacity': cfg.fillOpacity || 0.55 }, svg);
    }
    if (cfg.line !== false) {
      var pd = pts.map(function (pt, k) { return (k ? 'L' : 'M') + pt.x + ',' + pt.y; }).join('');
      el('path', { d: pd, fill: 'none', stroke: cfg.color, 'stroke-width': cfg.width || 2, 'stroke-linejoin': 'round' }, svg);
    }
    if (cfg.marker) {
      pts.forEach(function (pt) {
        el('circle', { cx: pt.x, cy: pt.y, r: (cfg.marker.size || 6) / 2, fill: cfg.marker.color || cfg.color }, svg);
      });
    }
    if (cfg.label) drawLabels(svg, cfg.labelIndex === undefined ? pts : pts.slice(cfg.labelIndex, cfg.labelIndex + 1), cfg);
    return pts;
  }

  /* ---------- public renderers ---------- */
  function renderCartesian(host, cfg, w, h) {
    var svg = el('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h }, host);
    el('rect', { x: 0.5, y: 0.5, width: w - 1, height: h - 1, fill: C.bg, stroke: C.border, 'stroke-width': 0.67 }, svg);
    if (cfg.title) txt(svg, w * 0.025, h * 0.02 + 9, cfg.title, { size: 18.67, weight: 700, fill: C.title, anchor: 'start' });

    var maxVal = 0;
    (cfg.series || []).forEach(function (s) {
      s.values.forEach(function (v) { if (v > maxVal) maxVal = v; });
    });
    (cfg.valueSeries || []).forEach(function (s) {
      s.values.forEach(function (v) { if (v > maxVal) maxVal = v; });
    });
    var ax = ticksFor(cfg.valAxis || {}, maxVal);
    var tickTexts = ax.ticks.map(function (t) { return E.format(t, (cfg.valAxis || {}).fmt); });
    var valLabelW = Math.max.apply(null, tickTexts.map(function (t) { return measure(svg, t, cfg.valAxisSize || 12, 400); }));
    var catLabelW = 0;
    cfg.cats.forEach(function (c) { catLabelW = Math.max(catLabelW, measure(svg, c, cfg.catAxisSize || 12, 400)); });
    var fr = frame(svg, cfg, w, h, {
      sideAxis: cfg.dir === 'h' ? 'bottom' : 'left',
      valLabelW: valLabelW,
      catLabelW: catLabelW,
      catLabelH: cfg.dir === 'h' ? 0 : (cfg.catRotate ? Math.abs(Math.sin(cfg.catRotate * Math.PI / 180)) * catLabelW + 16 : 12)
    });
    var p = fr.plot;

    if (cfg.kind === 'bar') {
      var n = cfg.cats.length, nS = cfg.series.length;
      var gap = cfg.gapWidth === undefined ? 60 : cfg.gapWidth;
      var overlap = cfg.overlap || 0;
      if (cfg.dir === 'h') {
        var span = p.h / n;
        var bw = span / (nS + gap / 100 + (nS - 1) * (overlap / 100));
        ax.ticks.forEach(function (t) {
          var x = p.x + p.w * ((t - ax.min) / (ax.max - ax.min));
          el('line', { x1: x, x2: x, y1: p.y, y2: p.y + p.h, stroke: C.grid, 'stroke-width': 0.67 }, svg);
          txt(svg, x, p.y + p.h + 9, E.format(t, cfg.valAxis.fmt), { size: 12, anchor: 'middle' });
        });
        el('line', { x1: p.x, x2: p.x, y1: p.y, y2: p.y + p.h, stroke: C.border, 'stroke-width': 0.67 }, svg);
        cfg.cats.forEach(function (c, i) { txt(svg, p.x - 5, p.y + span * (i + 0.5), c, { size: cfg.catAxisSize || 12, anchor: 'end' }); });
        var hSeries = cfg.legendReverse ? cfg.series.slice().reverse() : cfg.series;
        hSeries.forEach(function (s, si) {
          var pts = [];
          s.values.forEach(function (v, i) {
            var len = p.w * ((v - ax.min) / (ax.max - ax.min));
            var y = p.y + span * i + span * 0.5 - (nS * bw) / 2 + si * bw + (overlap ? 0 : 1);
            barPath(svg, p.x, y, len, bw - 1, s.colors ? s.colors[i] : s.color, 0);
            pts.push({ x: p.x + len, y: y + bw / 2, value: v });
          });
          if (s.label) drawLabels(svg, pts, { label: s.label });
        });
        if (cfg.valTitle) txt(svg, p.x + p.w / 2, p.y + p.h + 26, cfg.valTitle, { size: 10.67, anchor: 'middle' });
        if (cfg.catTitle) txt(svg, p.x - 40, p.y + p.h / 2, cfg.catTitle, { size: 10.67, anchor: 'middle', rotate: -90 });
      } else {
        var spanV = p.w / n;
        var bwV = spanV / (nS + gap / 100 + (nS - 1) * (overlap / 100));
        drawValAxis(svg, cfg, fr, ax, cfg.valAxis.fmt, true);
        drawCatLabels(svg, cfg, fr, cfg.cats, 'v');
        cfg.series.forEach(function (s, si) {
          var pts = [];
          s.values.forEach(function (v, i) {
            var hgt = p.h * ((v - ax.min) / (ax.max - ax.min));
            var x = p.x + spanV * i + spanV * 0.5 - (nS * bwV) / 2 + si * bwV;
            barPath(svg, x, p.y + p.h - hgt, bwV - 1, hgt, s.colors ? s.colors[i] : s.color, 0);
            pts.push({ x: x + bwV / 2, y: p.y + p.h - hgt, value: v });
          });
          if (s.label) drawLabels(svg, pts, { label: s.label, dir: cfg.dir });
        });
        (cfg.valueSeries || []).forEach(function (s) {
          pointSeries(svg, {
            kind: s.kind, color: s.color, width: s.width, fill: s.fill, fillOpacity: s.fillOpacity,
            line: s.line, marker: s.marker, label: s.label, labelIndex: s.labelIndex
          }, fr, ax, 0, s.values);
        });
        if (cfg.catTitle) txt(svg, p.x + p.w / 2, p.y + p.h + 26, cfg.catTitle, { size: 10.67, anchor: 'middle' });
      }
    } else {
      drawValAxis(svg, cfg, fr, ax, cfg.valAxis.fmt, true);
      drawCatLabels(svg, cfg, fr, cfg.cats, 'v');
      (cfg.valueSeries || []).forEach(function (s) {
        pointSeries(svg, {
          kind: s.kind, color: s.color, width: s.width, fill: s.fill, fillOpacity: s.fillOpacity,
          line: s.line, marker: s.marker, label: s.label, labelIndex: s.labelIndex
        }, fr, ax, 0, s.values);
      });
      if (cfg.catTitle) txt(svg, p.x + p.w / 2, p.y + p.h + 26, cfg.catTitle, { size: 10.67, anchor: 'middle' });
    }
    legendItems(svg, cfg, w, h, fr);
    return svg;
  }

  function renderDoughnut(host, cfg, w, h) {
    var svg = el('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h }, host);
    el('rect', { x: 0.5, y: 0.5, width: w - 1, height: h - 1, fill: C.bg, stroke: C.border, 'stroke-width': 0.67 }, svg);
    if (cfg.title) txt(svg, w * 0.025, h * 0.02 + 9, cfg.title, { size: 18.67, weight: 700, fill: C.title });

    var legendW = cfg.legend === 'right' ? 100 : 0;
    var cx = (w - legendW) / 2 + 4, cy = h / 2 + 18;
    var r = Math.min(w - legendW - 60, h - 64) / 2;
    var ri = r * (cfg.hole || 58) / 100;
    var total = cfg.values.reduce(function (a, b) { return a + b; }, 0) || 1;
    var a0 = -Math.PI / 2;

    cfg.values.forEach(function (v, i) {
      var a1 = a0 + (v / total) * Math.PI * 2;
      var large = (a1 - a0) > Math.PI ? 1 : 0;
      var d = 'M' + (cx + r * Math.cos(a0)) + ',' + (cy + r * Math.sin(a0)) +
        'A' + r + ',' + r + ' 0 ' + large + ' 1 ' + (cx + r * Math.cos(a1)) + ',' + (cy + r * Math.sin(a1)) +
        'L' + (cx + ri * Math.cos(a1)) + ',' + (cy + ri * Math.sin(a1)) +
        'A' + ri + ',' + ri + ' 0 ' + large + ' 0 ' + (cx + ri * Math.cos(a0)) + ',' + (cy + ri * Math.sin(a0)) + 'Z';
      el('path', { d: d, fill: cfg.colors[i], stroke: C.bg, 'stroke-width': 1.5 }, svg);

      var mid = (a0 + a1) / 2;
      var lx = cx + (r + 22) * Math.cos(mid), ly = cy + (r + 22) * Math.sin(mid);
      ly = Math.max(32, Math.min(h - 32, ly));
      var anchor = 'middle';
      if (Math.cos(mid) > 0.35) anchor = 'start';
      else if (Math.cos(mid) < -0.35) anchor = 'end';
      el('line', { x1: cx + r * Math.cos(mid), y1: cy + r * Math.sin(mid), x2: lx, y2: ly, stroke: '#bfd3f2', 'stroke-width': 0.7 }, svg);
      txt(svg, lx, ly - 11, E.format(v / total, '0.0%'), { size: 12, weight: 700, fill: '#ffffff', anchor: anchor });
      txt(svg, lx, ly + 2, E.format(v, '#,##0'), { size: 12, weight: 700, fill: '#ffffff', anchor: anchor });
      txt(svg, lx, ly + 15, 'Journeys', { size: 12, weight: 700, fill: '#ffffff', anchor: anchor });
      a0 = a1;
    });

    if (cfg.legend === 'right') {
      var lx0 = w - legendW + 6, ly0 = h / 2 - (cfg.cats.length * 22) / 2;
      cfg.cats.forEach(function (c, i) {
        var y = ly0 + i * 22;
        el('rect', { x: lx0, y: y - 4.5, width: 9, height: 9, fill: cfg.colors[i] }, svg);
        txt(svg, lx0 + 13, y, c, { size: 12, anchor: 'start' });
      });
    }
    return svg;
  }

  root.UKRailCharts = { cartesian: renderCartesian, doughnut: renderDoughnut, textWidth: textWidth, COLORS: C };
})(typeof self !== 'undefined' ? self : this);

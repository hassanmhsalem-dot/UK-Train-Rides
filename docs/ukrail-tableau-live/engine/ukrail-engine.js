/* =====================================================================
   UK National Rail Rides - live Tableau dashboard renderer
   ---------------------------------------------------------------------
   Renders the four dashboards of 3-UK_Train_Rides_Tableau_Dashboard.twbx
   from data/ukrail-data.js, which is exported from the workbook's own
   .hyper extract (31,653 rows, Extract.Extract).

   No dependencies, no network calls, no build step at load time.
   A dashboard module calls UKRAIL.register(id, spec); the engine mounts
   into every element carrying data-ukrail-dashboard="<id>".

   Coordinates are Tableau's: x/y/w/h on a 0..100000 grid per dashboard,
   scaled to spec.size. Colours, fonts, number formats and the sheet
   layout all come from the workbook.
   ===================================================================== */
(function () {
  'use strict';

  var DATA = window.UKRAIL_DATA;
  if (!DATA) throw new Error('ukrail-data.js must load before ukrail-engine.js');

  /* ---------- fields ------------------------------------------------ */
  var FIELDS = {};
  DATA.fields.forEach(function (f, i) { f.index = i; FIELDS[f.id] = f; });

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  var DP = FIELDS.date.values.map(function (iso) {
    var p = iso.split('-'), y = +p[0], m = +p[1], d = +p[2];
    var dt = new Date(Date.UTC(y, m - 1, d));
    return { y: y, m: m, d: d, dow: dt.getUTCDay(), iso: iso };
  });

  function rawVal(row, id) {
    switch (id) {
      case 'month': return MONTHS[DP[row[0]].m - 1];
      case 'mon': return MONTHS[DP[row[0]].m - 1].slice(0, 3);
      case 'dow': return DOW[DP[row[0]].dow];
      case 'dom': return DP[row[0]].d;
      default:
        var f = FIELDS[id], v = row[f.index];
        return f.type === 'cat' ? f.values[v] : v;
    }
  }

  /* ---------- measures ---------------------------------------------- */
  function sumOf(rows, field) {
    var i = FIELDS[field].index, s = 0, v;
    for (var k = 0; k < rows.length; k++) { v = rows[k][i]; if (v != null) s += v; }
    return s;
  }
  function sumIf(rows, field, where, value) {
    var i = FIELDS[field].index, s = 0, v;
    for (var k = 0; k < rows.length; k++) {
      if (rawVal(rows[k], where) === value) { v = rows[k][i]; if (v != null) s += v; }
    }
    return s;
  }
  function measureValue(rows, m) {
    if (m == null) return null;
    var i, v, s = 0, n = 0;
    switch (m.agg) {
      case 'count': return rows.length;
      case 'countd':
        var fi = FIELDS[m.field].index, seen = Object.create(null), c = 0;
        for (i = 0; i < rows.length; i++) { v = rows[i][fi]; if (!seen[v]) { seen[v] = 1; c++; } }
        return c;
      case 'sum': return sumOf(rows, m.field);
      case 'sumif': return sumIf(rows, m.field, m.where, m.value);
      case 'net': return sumOf(rows, m.field) - sumIf(rows, m.field, m.where, m.value);
      case 'refundrate':
        var tot = sumOf(rows, m.field);
        return tot ? sumIf(rows, m.field, m.where, m.value) / tot : null;
      case 'avg':
        var ai = FIELDS[m.field].index;
        for (i = 0; i < rows.length; i++) { v = rows[i][ai]; if (v != null) { s += v; n++; } }
        return n ? s / n : null;
      case 'rate':
        var k2 = 0;
        for (i = 0; i < rows.length; i++) if (rawVal(rows[i], m.field) === m.value) k2++;
        return rows.length ? k2 / rows.length : null;
      case 'ratio':
        var a = sumOf(rows, m.field), b = sumOf(rows, m.other);
        return b ? a / b : null;
      case 'top':
        var best = null, bv = -Infinity;
        groupBy(rows, m.field).forEach(function (g) {
          var val = measureValue(g.rows, m.of);
          if (val > bv) { bv = val; best = g.key; }
        });
        return best;
      case 'topThen':
        var gs = groupBy(rows, m.field), top = null, tv = -Infinity;
        gs.forEach(function (g) { var val = measureValue(g.rows, m.of); if (val > tv) { tv = val; top = g; } });
        return top ? measureValue(top.rows, m.then) : null;
    }
    return null;
  }

  /* ---------- grouping ---------------------------------------------- */
  function groupBy(rows, field) {
    var map = Object.create(null), order = [], i, k;
    for (i = 0; i < rows.length; i++) {
      k = rawVal(rows[i], field);
      if (!map[k]) { map[k] = { key: k, rows: [] }; order.push(k); }
      map[k].rows.push(rows[i]);
    }
    return order.map(function (key) { return map[key]; });
  }
  function series(rows, dim, m) {
    return groupBy(rows, dim).map(function (g) {
      return { key: g.key, value: measureValue(g.rows, m), rows: g.rows };
    });
  }
  function series2(rows, dim, stack, m) {
    return groupBy(rows, dim).map(function (g) {
      return {
        key: g.key,
        segs: groupBy(g.rows, stack).map(function (s) { return { key: s.key, value: measureValue(s.rows, m) }; }),
        total: measureValue(g.rows, m)
      };
    });
  }

  /* ---------- formatting -------------------------------------------- */
  function nf(n, d) {
    if (n == null || isNaN(n)) return '';
    var s = Math.abs(n).toFixed(d), parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + parts.join('.');
  }
  function fmt(kind, v) {
    if (v == null || (typeof v === 'number' && isNaN(v))) return '';
    switch (kind) {
      case 'money': return '\u00a3' + nf(v, 0);
      case 'money1': return '\u00a3' + nf(v, 1);
      case 'money2': return '\u00a3' + nf(v, 2);
      case 'int': return nf(v, 0);
      case 'dec1': return nf(v, 1);
      case 'dec2': return nf(v, 2);
      case 'pct0': return nf(v * 100, 0) + '%';
      case 'pct2': return nf(v * 100, 2) + '%';
      case 'pct3': return nf(v * 100, 3) + '%';
      default: return String(v);
    }
  }
  function fmtAxis(kind, v) {
    var money = kind === 'money' || kind === 'money1' || kind === 'money2';
    if (money) return '\u00a3' + nf(v, 0);
    if (Math.abs(v) >= 1000) return nf(v / 1000, 0) + 'K';
    return nf(v, 0);
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fit(s, px, fontPx) {
    s = String(s);
    var max = Math.floor(px / (fontPx * 0.53));
    if (s.length <= max) return s;
    return s.slice(0, Math.max(1, max - 1)) + '\u2026';
  }
  function niceTicks(max, count) {
    if (!(max > 0)) return [0, 1];
    var raw = max / (count || 4);
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag, step;
    if (norm <= 1) step = 1; else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5; else if (norm <= 5) step = 5; else step = 10;
    step *= mag;
    var out = [], v = 0;
    while (v <= max + step * 0.001) { out.push(v); v += step; }
    if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
    if (out.length < 2) out.push(step);
    return out;
  }

  var THEME = {
    bg: '#19222d', text: '#ffffff', dim: '#b9def1', axis: '#7f9ab0',
    grid: 'rgba(255,255,255,0.07)', blue: '#1170aa', orange: '#fc7d0b', grey: '#a3acb9'
  };

  /* ---------- svg helpers ------------------------------------------- */
  function text(x, y, s, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" fill="' + (o.fill || THEME.text) + '" font-size="' + (o.size || 9) + '"' +
      (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') +
      (o.weight ? ' font-weight="' + o.weight + '"' : '') +
      (o.rotate ? ' transform="rotate(' + o.rotate + ' ' + x + ' ' + y + ')"' : '') +
      '>' + esc(s) + '</text>';
  }
  function bar(x, y, w, h, fill, o) {
    o = o || {};
    return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) +
      '" height="' + Math.max(0, h).toFixed(1) + '" fill="' + fill + '"' +
      (o.rx ? ' rx="' + o.rx + '"' : '') +
      (o.pairs ? ' class="ukr-mark" data-pairs=\'' + esc(JSON.stringify(o.pairs)) + '\'' : '') +
      (o.title ? '><title>' + esc(o.title) + '</title></rect>' : '/>');
  }
  function svg(w, h, body) {
    return '<svg class="ukr-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h +
      '" xmlns="http://www.w3.org/2000/svg" font-family="inherit">' + body + '</svg>';
  }

  function head(w, title, titleSize) {
    if (!title) return { body: '', top: 4 };
    var size = titleSize || 13;
    var maxChars = Math.max(12, Math.floor((w - 18) / (size * 0.52)));
    var lines = [title];
    if (title.length > maxChars) {
      var words = title.split(' '), cut = 1, bestDiff = 1e9;
      for (var i = 1; i < words.length; i++) {
        var a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        if (Math.max(a.length, b.length) > maxChars) continue;
        var diff = Math.abs(a.length - b.length);
        if (diff < bestDiff) { bestDiff = diff; cut = i; }
      }
      lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    }
    var body = lines.map(function (ln, i) {
      return text(w / 2, 15 + i * (size + 3), ln, { anchor: 'middle', size: size });
    }).join('');
    return { body: body, top: 15 + (lines.length - 1) * (size + 3) + 12 };
  }

  /* ---------- renderers --------------------------------------------- */
  var R = {};

  R.kpi = function (sheet, rows, ctx) {
    var v = measureValue(rows, sheet.measure);
    return '<div class="ukr-kpi">' +
      '<div class="ukr-kpi-label">' + esc(sheet.label) + '</div>' +
      '<div class="ukr-kpi-value" style="font-size:' + (sheet.valueSize || 16) + 'px">' +
      esc(fmt(sheet.format, v)) + esc(sheet.suffix || '') + '</div></div>';
  };

  R.barH = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var stacked = !!(sheet.color && FIELDS[sheet.color]);
    var data = stacked ? series2(rows, sheet.dim, sheet.color, sheet.measure) : series(rows, sheet.dim, sheet.measure);
    if (sheet.sort !== 'none') data.sort(function (a, b) {
      return (stacked ? b.total : b.value) - (stacked ? a.total : a.value);
    });
    if (sheet.limit) data = data.slice(0, sheet.limit);

    var max = 0;
    data.forEach(function (d) { max = Math.max(max, stacked ? d.total : (d.value || 0)); });
    var maxCount = 0;
    if (sheet.colorBy === 'count') data.forEach(function (d) { maxCount = Math.max(maxCount, (d.rows || []).length); });
    var ticks = sheet.axis === false ? [] : (sheet.ticks || niceTicks(max, sheet.axisTicks || 4));
    var axisMax = sheet.ticks ? (max || 1) * 1.06 : (ticks.length ? ticks[ticks.length - 1] : max || 1);

    var labelW = sheet.labelWidth || Math.min(w * 0.45, 200);
    var padL = labelW + 6, padR = sheet.padR || (sheet.valueLabels === false ? 8 : 52);
    var padB = sheet.axis === false ? 8 : 26;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(10, (h - hd.top - padB) * (sheet.fitHeight || 1));
    var n = Math.max(1, data.length), slot = plotH / n;
    var barH = Math.min(sheet.barHeight || 15, slot * (sheet.barFill || 0.6));

    if (sheet.axis !== false) {
      ticks.forEach(function (t) {
        var x = padL + plotW * (t / axisMax);
        body += '<line x1="' + x.toFixed(1) + '" y1="' + hd.top + '" x2="' + x.toFixed(1) + '" y2="' +
          (hd.top + plotH).toFixed(1) + '" stroke="' + THEME.grid + '"/>';
        body += text(x, hd.top + plotH + 11, fmtAxis(sheet.axisFormat || sheet.format, t),
          { anchor: 'middle', size: 8.5, fill: THEME.axis });
      });
      body += text(padL + plotW / 2, hd.top + plotH + 23, sheet.axisTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim });
    }

    data.forEach(function (d, i) {
      var y = hd.top + slot * i + (slot - barH) / 2;
      body += text(padL - 5, y + barH / 2 + 3, fit(ctx.name(sheet.dim, d.key), labelW, 8.5),
        { anchor: 'end', size: 9.5, fill: THEME.dim });
      if (stacked) {
        var x = padL;
        var segs = d.segs;
        if (sheet.stackOrder) segs = sheet.stackOrder.map(function (k) {
          return segs.filter(function (s) { return s.key === k; })[0] || { key: k, value: 0 };
        });
        segs.forEach(function (s) {
          var bw = plotW * ((s.value || 0) / axisMax);
          body += bar(x, y, bw, barH, ctx.color(sheet.color, s.key), {
            pairs: [{ field: sheet.dim, member: d.key }, { field: sheet.color, member: s.key }],
            title: d.key + ' / ' + s.key + ': ' + fmt(sheet.format, s.value)
          });
          if (sheet.valueLabels !== false && bw > 30) {
            body += text(x + bw / 2, y + barH / 2 + 3, fmt(sheet.format, s.value),
              { anchor: 'middle', size: 8.5, fill: THEME.text });
          }
          x += bw;
        });
      } else {
        var bw2 = plotW * ((d.value || 0) / axisMax);
        var col = sheet.colorBy === 'value' ? ctx.colorScale(d.value, max)
          : sheet.colorBy === 'count' ? ctx.colorScale((d.rows || []).length, maxCount)
          : ctx.color(sheet.color, d.key);
        body += bar(padL, y, bw2, barH, col, {
          pairs: [{ field: sheet.dim, member: d.key }],
          title: d.key + ': ' + fmt(sheet.format, d.value)
        });
        if (sheet.valueLabels !== false) {
          body += text(Math.min(padL + bw2 + 4, w - 3), y + barH / 2 + 3, ctx.label(d, d.value),
            { size: 8, fill: THEME.text });
        }
      }
    });
    return svg(w, h, body);
  };

  R.barV = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var data = series(rows, sheet.dim, sheet.measure);
    if (sheet.order) data.sort(function (a, b) { return sheet.order.indexOf(a.key) - sheet.order.indexOf(b.key); });
    else if (sheet.sort === 'value-desc') data.sort(function (a, b) { return b.value - a.value; });

    var max = 0;
    data.forEach(function (d) { max = Math.max(max, d.value || 0); });
    var ticks = sheet.axis === false ? [] : (sheet.ticks || niceTicks(max, 4));
    var axisMax = sheet.ticks ? (max || 1) * 1.06 : (ticks.length ? ticks[ticks.length - 1] : (max || 1) * 1.18);

    var padL = sheet.axis === false ? 8 : 52, padR = 10, padB = sheet.axis === false ? 22 : 34;
    var top = hd.top + (sheet.valueLabels === false ? 2 : 15);
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(10, (h - top - padB) * (sheet.fitHeight || 1));

    if (sheet.axis !== false) {
      ticks.forEach(function (t) {
        var y = top + plotH - plotH * (t / axisMax);
        body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
          '" stroke="' + THEME.grid + '"/>';
        body += text(padL - 5, y + 3, fmtAxis(sheet.axisFormat || sheet.format, t), { anchor: 'end', size: 8.5, fill: THEME.axis });
      });
      body += text(14, top + plotH / 2, sheet.axisTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim, rotate: -90 });
    }
    body += '<line x1="' + padL + '" y1="' + (top + plotH) + '" x2="' + (padL + plotW) + '" y2="' + (top + plotH) +
      '" stroke="' + THEME.axis + '"/>';

    var n = Math.max(1, data.length), slot = plotW / n;
    var bw = Math.min(sheet.barWidth || 60, slot * (sheet.barSlot || 0.7));
    data.forEach(function (d, i) {
      var x = padL + slot * i + (slot - bw) / 2;
      var bh = plotH * ((d.value || 0) / axisMax);
      var col = sheet.colorBy === 'value' ? ctx.colorScale(d.value, max) : ctx.color(sheet.color, d.key);
      body += bar(x, top + plotH - bh, bw, bh, col, {
        pairs: [{ field: sheet.dim, member: d.key }],
        title: d.key + ': ' + fmt(sheet.format, d.value)
      });
      if (sheet.valueLabels !== false) {
        body += text(x + bw / 2, top + plotH - bh - 4, ctx.label(d, d.value), { anchor: 'middle', size: 8, fill: THEME.text });
      }
      body += text(x + bw / 2, top + plotH + 12, fit(ctx.name(sheet.dim, d.key), slot - 2, 8.5),
        { anchor: 'middle', size: 9.5, fill: THEME.dim });
    });
    return svg(w, h, body);
  };

  R.grouped = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var cats = sheet.categories, ms = sheet.measures, vals = {}, max = 0;
    cats.forEach(function (c) {
      var sub = rows.filter(function (r) { return rawVal(r, sheet.dim) === c; });
      vals[c] = ms.map(function (m) { var v = measureValue(sub, m); max = Math.max(max, v || 0); return v; });
    });
    var ticks = sheet.ticks || niceTicks(max, 3);
    var axisMax = sheet.ticks ? (max || 1) * 1.06 : (ticks[ticks.length - 1] || 1);
    var padL = 52, padR = 8, padB = 44, top = hd.top + 28;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(10, (h - top - padB) * (sheet.fitHeight || 1));

    ticks.forEach(function (t) {
      var y = top + plotH - plotH * (t / axisMax);
      body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
        '" stroke="' + THEME.grid + '"/>';
      body += text(padL - 5, y + 3, fmtAxis(sheet.axisFormat || 'money', t), { anchor: 'end', size: 8.5, fill: THEME.axis });
    });
    body += text(14, top + plotH / 2, sheet.axisTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim, rotate: -90 });
    body += '<line x1="' + padL + '" y1="' + (top + plotH) + '" x2="' + (padL + plotW) + '" y2="' + (top + plotH) +
      '" stroke="' + THEME.axis + '"/>';
    body += text(padL + plotW / 2, hd.top + 10, sheet.dimTitle || '', { anchor: 'middle', size: 10, fill: THEME.dim });

    var slot = plotW / cats.length;
    cats.forEach(function (c) {
      var gw = Math.min(slot * 0.88, 200), bw = gw / ms.length;
      var cx = padL + slot * (cats.indexOf(c)) + slot / 2;
      body += text(cx, top - 6, c, { anchor: 'middle', size: 9.5, fill: THEME.dim });
      ms.forEach(function (m, mi) {
        var v = vals[c][mi] || 0, bh = plotH * (v / axisMax);
        var x = cx - gw / 2 + bw * mi;
        body += bar(x, top + plotH - bh, bw - 1, bh, m.color, {
          pairs: [{ field: sheet.dim, member: c }],
          title: c + ' / ' + m.label + ': ' + fmt('money', v)
        });
        body += text(x + bw / 2, top + plotH - bh - 3, fmt('money', v), { anchor: 'middle', size: 8.5, fill: THEME.text });
        body += text(x + bw / 2, top + plotH + 11, fit(m.label, bw + 14, 8), { anchor: 'middle', size: 8, fill: THEME.dim });
      });
    });
    return svg(w, h, body);
  };

  R.line = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var data = series(rows, sheet.dim, sheet.measure);
    data.sort(function (a, b) {
      if (sheet.order) return sheet.order.indexOf(a.key) - sheet.order.indexOf(b.key);
      return a.key - b.key;
    });
    if (sheet.limit) data = data.slice(0, sheet.limit);
    var max = 0;
    data.forEach(function (d) { max = Math.max(max, d.value || 0); });
    var ticks = sheet.ticks || niceTicks(max, 4);
    var axisMax = sheet.ticks ? (max || 1) * 1.06 : (ticks[ticks.length - 1] || 1);
    var padL = 58, padR = 14, padB = 30, top = hd.top + 12;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(10, (h - top - padB) * (sheet.fitHeight || 1));

    ticks.forEach(function (t) {
      var y = top + plotH - plotH * (t / axisMax);
      body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
        '" stroke="' + THEME.grid + '"/>';
      body += text(padL - 5, y + 3, fmtAxis('money', t), { anchor: 'end', size: 8.5, fill: THEME.axis });
    });
    body += text(14, top + plotH / 2, sheet.axisTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim, rotate: -90 });
    body += text(padL + plotW / 2, top + plotH + 26, sheet.xTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim });
    body += '<line x1="' + padL + '" y1="' + (top + plotH) + '" x2="' + (padL + plotW) + '" y2="' + (top + plotH) +
      '" stroke="' + THEME.axis + '"/>';

    var n = Math.max(1, data.length - 1);
    var pts = data.map(function (d, i) {
      return [padL + plotW * (i / n), top + plotH - plotH * ((d.value || 0) / axisMax)];
    });
    body += '<path d="' + pts.map(function (p, i) {
      return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ') + '" fill="none" stroke="' + (sheet.lineColor || THEME.blue) + '" stroke-width="1.6"/>';

    var step = Math.ceil(data.length / (sheet.xTicks || 14));
    data.forEach(function (d, i) {
      if (i % step === 0 || i === data.length - 1) {
        body += text(pts[i][0], top + plotH + 12, String(d.key), { anchor: 'middle', size: 8.5, fill: THEME.axis });
      }
      body += '<circle cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="5" fill="transparent"' +
        ' class="ukr-mark" data-pairs=\'' + esc(JSON.stringify([{ field: sheet.dim, member: d.key }])) + '\'><title>' +
        esc(d.key + ': ' + fmt(sheet.format, d.value)) + '</title></circle>';
    });
    if (sheet.valueLabels !== false) {
      var maxI = 0;
      data.forEach(function (d, i) { if ((d.value || 0) > (data[maxI].value || 0)) maxI = i; });
      [0, maxI].forEach(function (i, k) {
        if (k === 1 && i === 0) return;
        body += text(Math.min(pts[i][0] + 2, w - 44), Math.max(pts[i][1] - 7, 10), fmt(sheet.format, data[i].value),
          { size: 9.5, fill: THEME.text });
      });
    }
    return svg(w, h, body);
  };

  R.pie = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var data = series(rows, sheet.dim, sheet.measure);
    if (sheet.order) data.sort(function (a, b) { return sheet.order.indexOf(a.key) - sheet.order.indexOf(b.key); });
    var total = data.reduce(function (s, d) { return s + (d.value || 0); }, 0) || 1;
    var avail = (h - hd.top) * (sheet.fitHeight || 1);
    var cy = hd.top + avail / 2 + 2, r = Math.min(w * 0.19, avail * 0.36);
    var cx = w * (sheet.cx || 0.5), a0 = -Math.PI / 2;

    data.forEach(function (d) {
      var frac = (d.value || 0) / total, a1 = a0 + frac * Math.PI * 2;
      var large = frac > 0.5 ? 1 : 0;
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      var col = ctx.color(sheet.color, d.key);
      var pairs = esc(JSON.stringify([{ field: sheet.dim, member: d.key }]));
      body += '<path class="ukr-mark" data-pairs=\'' + pairs + '\' d="M' + cx + ' ' + cy + ' L' +
        x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(1) + ' ' +
        y1.toFixed(1) + ' Z" fill="' + col + '" stroke="' + THEME.bg + '" stroke-width="1"><title>' +
        esc(d.key + ': ' + fmt(sheet.format, d.value)) + '</title></path>';
      var mid = (a0 + a1) / 2, right = Math.cos(mid) >= 0;
      var lx = cx + (r + 19) * Math.cos(mid), ly = cy + (r + 7) * Math.sin(mid);
      var anchor = right ? 'start' : 'end';
      body += text(lx, ly - 6, fmt(sheet.format, d.value), { anchor: anchor, size: 10 });
      body += text(lx, ly + 4, nf(frac * 100, 3) + '%', { anchor: anchor, size: 10 });
      body += text(lx, ly + 14, String(ctx.name(sheet.dim, d.key)), { anchor: anchor, size: 10, fill: col });
      a0 = a1;
    });
    if (sheet.inner !== 0) {
      body += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * (sheet.inner || 0.45)).toFixed(1) +
        '" fill="' + THEME.bg + '"/>';
    }
    return svg(w, h, body);
  };

  /* 100% stacked horizontal bars: one row per measure, split by a dimension */
  R.stack100 = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var members = sheet.members, rowsSpec = sheet.rowsSpec;
    var padL = sheet.labelWidth || 92, padR = 10, top = hd.top + 18;
    var plotH = Math.max(10, h - top - 24), plotW = Math.max(10, w - padL - padR);
    body += text(padL + plotW / 2, hd.top + 10, sheet.dimTitle || '', { anchor: 'middle', size: 10, fill: THEME.dim });

    var slot = plotH / rowsSpec.length, barH = Math.min(sheet.barHeight || 36, slot * 0.74);
    rowsSpec.forEach(function (rs, i) {
      var vals = members.map(function (m) {
        var sub = rows.filter(function (r) { return rawVal(r, sheet.color) === m; });
        return measureValue(sub, rs.measure);
      });
      var tot = vals.reduce(function (a, b) { return a + (b || 0); }, 0) || 1;
      var y = top + slot * i + (slot - barH) / 2;
      body += text(padL - 6, y + barH / 2 + 3, rs.label, { anchor: 'end', size: 10, fill: THEME.dim });
      var x = padL;
      members.forEach(function (m, mi) {
        var frac = (vals[mi] || 0) / tot, bw = plotW * frac;
        body += bar(x, y, bw, barH, ctx.color(sheet.color, m), {
          pairs: [{ field: sheet.color, member: m }],
          title: rs.label + ' / ' + m + ': ' + nf(frac * 100, 2) + '%'
        });
        var inside = bw > 56;
        var tx = inside ? x + bw / 2 : Math.min(x + bw + 4, w - 4);
        body += text(tx, y + barH / 2 - 2, nf(frac * 100, 2) + '%', { anchor: inside ? 'middle' : 'start', size: 9.5 });
        body += text(tx, y + barH / 2 + 10, m, { anchor: inside ? 'middle' : 'start', size: 9.5 });
        x += bw;
      });
    });
    return svg(w, h, body);
  };

  /* 100% stacked vertical columns: x = dimension, segments = share of column */
  R.stack100v = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var data = series2(rows, sheet.dim, sheet.color, sheet.measure);
    if (sheet.order) data.sort(function (a, b) { return sheet.order.indexOf(a.key) - sheet.order.indexOf(b.key); });
    var padL = 34, padR = 8, padB = 26, top = hd.top + 6;
    var plotW = Math.max(10, w - padL - padR), plotH = Math.max(10, h - top - padB);
    var slot = plotW / Math.max(1, data.length), bw = Math.min(sheet.barWidth || 26, slot * 0.8);
    [0, 0.5, 1].forEach(function (t) {
      var y = top + plotH - plotH * t;
      body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
        '" stroke="' + THEME.grid + '"/>';
      body += text(padL - 4, y + 3, Math.round(t * 100) + '%', { anchor: 'end', size: 8.5, fill: THEME.axis });
    });
    data.forEach(function (d, i) {
      var x = padL + slot * i + (slot - bw) / 2, y = top + plotH;
      var tot = d.segs.reduce(function (s, g) { return s + (g.value || 0); }, 0) || 1;
      var segs = d.segs;
      if (sheet.stackOrder) segs = sheet.stackOrder.map(function (k) {
        return segs.filter(function (s) { return s.key === k; })[0] || { key: k, value: 0 };
      });
      segs.forEach(function (s) {
        var bh = plotH * ((s.value || 0) / tot);
        y -= bh;
        body += bar(x, y, bw, bh, ctx.color(sheet.color, s.key), {
          pairs: [{ field: sheet.dim, member: d.key }, { field: sheet.color, member: s.key }],
          title: d.key + ' / ' + s.key + ': ' + nf((s.value || 0) / tot * 100, 1) + '%'
        });
        if (bh > 11) {
          body += text(x + bw / 2, y + bh / 2 + 3, nf((s.value || 0) / tot * 100, 0) + '%',
            { anchor: 'middle', size: 8.5 });
        }
      });
      body += text(x + bw / 2, top + plotH + 12, fit(String(ctx.name(sheet.dim, d.key)), slot - 1, 8),
        { anchor: 'middle', size: 8, fill: THEME.dim });
    });
    return svg(w, h, body);
  };

  /* stacked vertical bars with real values (not 100%) */
  R.stackedV = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var data = series2(rows, sheet.dim, sheet.color, sheet.measure);
    if (sheet.order) data.sort(function (a, b) { return sheet.order.indexOf(a.key) - sheet.order.indexOf(b.key); });
    var max = 0;
    data.forEach(function (d) { max = Math.max(max, d.total || 0); });
    var ticks = niceTicks(max, 3), axisMax = ticks[ticks.length - 1] || 1;
    var padL = 46, padR = 8, padB = 30, top = hd.top + 8;
    var plotW = Math.max(10, w - padL - padR), plotH = Math.max(10, h - top - padB);
    ticks.forEach(function (t) {
      var y = top + plotH - plotH * (t / axisMax);
      body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
        '" stroke="' + THEME.grid + '"/>';
      body += text(padL - 4, y + 3, fmtAxis('int', t), { anchor: 'end', size: 8.5, fill: THEME.axis });
    });
    var slot = plotW / Math.max(1, data.length), bw = Math.min(sheet.barWidth || 90, slot * 0.7);
    data.forEach(function (d, i) {
      var x = padL + slot * i + (slot - bw) / 2, y = top + plotH;
      var segs = d.segs;
      if (sheet.stackOrder) segs = sheet.stackOrder.map(function (k) {
        return segs.filter(function (s) { return s.key === k; })[0] || { key: k, value: 0 };
      });
      segs.forEach(function (s) {
        var bh = plotH * ((s.value || 0) / axisMax);
        y -= bh;
        body += bar(x, y, bw, bh, ctx.color(sheet.color, s.key), {
          pairs: [{ field: sheet.dim, member: d.key }, { field: sheet.color, member: s.key }],
          title: d.key + ' / ' + s.key + ': ' + fmt('int', s.value)
        });
        if (bh > 12) body += text(x + bw / 2, y + bh / 2 + 3, fmt('int', s.value), { anchor: 'middle', size: 8 });
        else if (s.value) body += text(x + bw + 3, y + bh / 2 + 3, fmt('int', s.value), { anchor: 'start', size: 8, fill: THEME.text });
      });
      body += text(x + bw / 2, top + plotH + 12, fit(String(ctx.name(sheet.dim, d.key)), slot - 2, 8.5),
        { anchor: 'middle', size: 9.5, fill: THEME.dim });
    });
    return svg(w, h, body);
  };

  /* dual axis: bars (left) + line (right) */
  R.dual = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, hd = head(w, sheet.title), body = hd.body;
    var bars = series(rows, sheet.dim, sheet.barMeasure);
    var line = series(rows, sheet.dim, sheet.lineMeasure);
    bars.sort(function (a, b) { return a.key - b.key; });
    line.sort(function (a, b) { return a.key - b.key; });
    var maxBar = 0, maxLine = 0;
    bars.forEach(function (d) { maxBar = Math.max(maxBar, d.value || 0); });
    line.forEach(function (d) { maxLine = Math.max(maxLine, d.value || 0); });
    var bT = sheet.barTicks || niceTicks(maxBar, 3), lT = sheet.lineTicks || niceTicks(maxLine, 3);
    var bMax = sheet.barTicks ? bT[bT.length - 1] * 1.04 : (bT[bT.length - 1] || 1);
    var lMax = sheet.lineTicks ? lT[lT.length - 1] * 1.04 : (lT[lT.length - 1] || 1);
    var padL = 32, padR = 58, padB = 32, top = hd.top + 6;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(10, (h - top - padB) * (sheet.fitHeight || 1));

    bT.forEach(function (t) {
      var y = top + plotH - plotH * (t / bMax);
      body += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + y.toFixed(1) +
        '" stroke="' + THEME.grid + '"/>';
      body += text(padL - 4, y + 3, fmtAxis('int', t), { anchor: 'end', size: 8.5, fill: THEME.axis });
    });
    lT.forEach(function (t) {
      var y = top + plotH - plotH * (t / lMax);
      body += text(padL + plotW + 4, y + 3, fmtAxis('money', t), { anchor: 'start', size: 8.5, fill: THEME.axis });
    });
    body += text(9, top + plotH / 2, sheet.leftTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim, rotate: -90 });
    body += text(w - 7, top + plotH / 2, sheet.rightTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim, rotate: 90 });
    body += text(padL + plotW / 2, top + plotH + 24, sheet.xTitle || '', { anchor: 'middle', size: 9.5, fill: THEME.dim });
    body += '<line x1="' + padL + '" y1="' + (top + plotH) + '" x2="' + (padL + plotW) + '" y2="' + (top + plotH) +
      '" stroke="' + THEME.axis + '"/>';

    var slot = plotW / Math.max(1, bars.length), bw = Math.min(sheet.barWidth || 30, slot * 0.8);
    bars.forEach(function (d, i) {
      var x = padL + slot * i + (slot - bw) / 2;
      var bh = plotH * ((d.value || 0) / bMax);
      body += bar(x, top + plotH - bh, bw, bh, THEME.blue, {
        pairs: [{ field: sheet.dim, member: d.key }],
        title: 'Hour ' + d.key + ': ' + fmt('int', d.value) + ' tickets'
      });
      body += text(x + bw / 2, top + plotH + 12, String(d.key), { anchor: 'middle', size: 8.5, fill: THEME.axis });
    });
    var pts = line.map(function (d, i) {
      return [padL + slot * i + slot / 2, top + plotH - plotH * ((d.value || 0) / lMax)];
    });
    body += '<path d="' + pts.map(function (p, i) {
      return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ') + '" fill="none" stroke="' + THEME.orange + '" stroke-width="1.5"/>';
    line.forEach(function (d, i) {
      var p = pts[i];
      body += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="5" fill="transparent" class="ukr-mark" ' +
        'data-pairs=\'' + esc(JSON.stringify([{ field: sheet.dim, member: d.key }])) + '\'><title>Hour ' + d.key + ': ' +
        fmt('money', d.value) + '</title></circle>';
      if (sheet.lineLabels !== false && i % (sheet.labelEvery || 1) === 0) {
        body += text(p[0], Math.max(p[1] - 5, 9), fmt('money', d.value), { anchor: 'middle', size: 8.5 });
      }
    });
    return svg(w, h, body);
  };

  /* colour legend, matching Tableau's legend card */
  R.legend = function (sheet, rows, ctx) {
    var w = ctx.w, h = ctx.h, body = '';
    var members = sheet.members, pad = sheet.box ? 8 : 0;
    if (sheet.box) {
      body += '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) +
        '" fill="none" stroke="#ffffff" stroke-opacity="0.75"/>';
    }
    var step = Math.min(15, (h - pad * 2 - (sheet.title ? 14 : 0)) / Math.max(1, members.length));
    var y = pad + 8;
    if (sheet.title) {
      body += text(w / 2, y, sheet.title, { anchor: 'middle', size: 10.5, fill: THEME.dim });
      y += 13;
    }
    members.forEach(function (m) {
      body += '<rect x="' + (pad + 6) + '" y="' + (y - 7) + '" width="9" height="9" fill="' + ctx.color(sheet.color, m) + '"/>';
      body += text(pad + 20, y + 1, m, { size: 10.5, fill: THEME.dim });
      y += step;
    });
    return svg(w, h, body);
  };

  /* ---------- dashboard --------------------------------------------- */
  var REGISTRY = {};

  function register(id, spec) { REGISTRY[id] = spec; }

  function build(root, spec) {
    var W = spec.size.w, H = spec.size.h;
    root.classList.add('ukr-dash');
    var canvas = document.createElement('div');
    canvas.className = 'ukr-canvas';
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.style.background = spec.background || THEME.bg;
    root.appendChild(canvas);

    var state = { quick: {}, cross: null };

    function colorFor(field, member) {
      if (typeof field === 'string' && field.charAt(0) === '#') return field;
      var m = (spec.colors && spec.colors[field]) || null;
      if (m && m[member]) return m[member];
      var pal = (spec.palettes && spec.palettes[field]) || [THEME.blue, THEME.orange, THEME.grey];
      var list = FIELDS[field] && FIELDS[field].values ? FIELDS[field].values : [];
      var i = list.indexOf(member);
      return pal[(i < 0 ? 0 : i) % pal.length];
    }
    function colorScale(v, max) {
      var stops = spec.scale || ['#b9def1', '#8ab9d9', '#6798c1', '#4777a5', '#2b5784'];
      var t = max > 0 ? v / max : 0;
      return stops[Math.min(stops.length - 1, Math.floor(t * stops.length))];
    }
    function nameOf(field, key) {
      var a = spec.aliases && spec.aliases[field];
      return a && a[key] != null ? a[key] : key;
    }
    function labelFor(sheet) {
      if (!sheet.labelFn) return function (d, v) { return fmt(sheet.format, v); };
      return function (d, v) { return sheet.labelFn(d, v, sheet); };
    }

    function passes(row, sheetId) {
      for (var k in state.quick) {
        var f = state.quick[k];
        if (!f) continue;
        var v = rawVal(row, k);
        if (f.range) { if (v < f.range[0] || v > f.range[1]) return false; }
        else if (f.set && !f.set[v]) return false;
      }
      if (state.cross && state.cross.sheet !== sheetId) {
        for (var i = 0; i < state.cross.pairs.length; i++) {
          var p = state.cross.pairs[i];
          if (rawVal(row, p.field) !== p.member) return false;
        }
      }
      return true;
    }
    function rowsFor(sheet) {
      var out = [], i;
      for (i = 0; i < DATA.rows.length; i++) {
        var r = DATA.rows[i];
        if (sheet.where && !sheet.where.in.some(function (m) { return rawVal(r, sheet.where.field) === m; })) continue;
        if (passes(r, sheet.id)) out.push(r);
      }
      return out;
    }

    function scaleCanvas() {
      var avail = root.clientWidth || W;
      var hostEl = root.parentNode;
      var stageEl = (hostEl && hostEl.closest) ? hostEl.closest('.dview-stage') : null;
      var boxH = H;
      if (stageEl) {
        var sb = stageEl.getBoundingClientRect();
        var free = sb.bottom - root.getBoundingClientRect().top - 6;
        if (free > 120) boxH = free;
      }
      /* the dashboard fills the frame it sits in: x and y are mapped separately,
         so the sheet zones grow into the space instead of sitting inside a fixed
         1257x534 canvas with a dark band around them */
      canvas.style.transform = 'scale(' + (avail / W) + ',' + (boxH / H) + ')';
      canvas.style.left = '0px';
      root.style.height = Math.round(boxH) + 'px';
      root.style.marginTop = '0px';
    }

    function px(v) { return Math.round(v / 100000 * W); }
    function py(v) { return Math.round(v / 100000 * H); }
    function place(el, z) {
      el.style.left = px(z.x) + 'px';
      el.style.top = py(z.y) + 'px';
      el.style.width = px(z.w) + 'px';
      el.style.height = py(z.h) + 'px';
    }

    function draw() {
      canvas.innerHTML = '';
      if (spec.title) {
        var t = spec.title, el = document.createElement('div');
        el.className = 'ukr-zone ukr-title';
        place(el, t);
        el.style.background = t.bg || 'transparent';
        el.style.color = t.color || '#fff';
        el.style.fontSize = (t.fontSize || 18) + 'px';
        el.textContent = t.text;
        canvas.appendChild(el);
      }
      (spec.filters || []).forEach(function (f) { canvas.appendChild(filterEl(f)); });

      (spec.sheets || []).forEach(function (sheet) {
        var el = document.createElement('div');
        el.className = 'ukr-zone ukr-sheet' + (sheet.type === 'kpi' ? ' ukr-sheet-kpi' : '');
        place(el, sheet);
        if (sheet.bg) el.style.background = sheet.bg;
        var rows = rowsFor(sheet);
        var ctx = { w: px(sheet.w), h: py(sheet.h), color: colorFor, colorScale: colorScale,
                    label: labelFor(sheet), name: nameOf };
        var render = R[sheet.type];
        if (!render) throw new Error('unknown sheet type ' + sheet.type);
        try {
          el.innerHTML = render(sheet, rows, ctx);
        } catch (err) {
          el.innerHTML = '<div class="ukr-error">' + esc(sheet.id) + ': ' + esc(err.message) + ' @ ' +
            esc(String(err.stack || '').split('\n').slice(1, 4).join(' | ')) + '</div>';
          if (window.console) console.error(sheet.id, err);
        }
        if (sheet.type !== 'kpi' && sheet.type !== 'legend') {
          el.classList.add('ukr-clickable');
          el.addEventListener('click', function (ev) {
            var node = ev.target.closest && ev.target.closest('[data-pairs]');
            if (!node) {
              /* the value labels are drawn on top of the bars, so a click that lands
                 on a label used to hit nothing. Look through the ink to the mark
                 underneath, so clicking a bar's number selects that bar. */
              var stack = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [];
              for (var si = 0; si < stack.length; si++) {
                var under = stack[si].closest && stack[si].closest('[data-pairs]');
                if (under) { node = under; break; }
              }
            }
            if (!node) return;
            var pairs = JSON.parse(node.getAttribute('data-pairs'));
            if (!pairs || !pairs.length) return;   /* an empty selection must not blank the dashboard */
            var same = state.cross && state.cross.sheet === sheet.id &&
              JSON.stringify(state.cross.pairs) === JSON.stringify(pairs);
            state.cross = same ? null : { pairs: pairs, sheet: sheet.id };
            draw();
          });
        }
        canvas.appendChild(el);
      });

      if (state.cross || Object.keys(state.quick).length) canvas.appendChild(resetChip());
      scaleCanvas();
      /* tell the page shell what this dashboard is carrying, so the Reset caption
         and the button's active/inactive state are never out of date */
      try { root.dispatchEvent(new CustomEvent('ukrail-draw', { bubbles: true })); } catch (e) {}
    }

    function resetChip() {
      var el = document.createElement('button');
      el.className = 'ukr-reset';
      var parts = [];
      if (state.cross) state.cross.pairs.forEach(function (p) { parts.push(p.member); });
      Object.keys(state.quick).forEach(function (k) {
        var f = state.quick[k];
        if (f && f.range) parts.push(k + ' ' + f.range[0] + '\u2013' + f.range[1]);
        else if (f && f.set) parts.push(Object.keys(f.set).join(', '));
      });
      el.innerHTML = '<span>' + esc(parts.join(' \u00b7 ')) + '</span><b>\u2715</b>';
      el.title = 'Clear every filter on this dashboard (Esc)';
      el.addEventListener('click', function () { state.cross = null; state.quick = {}; draw(); });
      return el;
    }

    function filterEl(f) {
      var el = document.createElement('div');
      el.className = 'ukr-zone ukr-filter';
      place(el, f);
      var members;
      if (f.field === 'month') members = ['January', 'February', 'March', 'April'];
      else members = (FIELDS[f.field].values || []).slice();
      if (f.order) members.sort(function (a, b) { return f.order.indexOf(a) - f.order.indexOf(b); });
      var cur = state.quick[f.field];

      var lab = document.createElement('div');
      lab.className = 'ukr-filter-label';
      lab.textContent = f.label;
      el.appendChild(lab);

      if (f.mode === 'range') {
        var wrap = document.createElement('div');
        wrap.className = 'ukr-range';
        var lo = document.createElement('span'); lo.className = 'ukr-range-end'; lo.textContent = f.min;
        var hi = document.createElement('span'); hi.className = 'ukr-range-end'; hi.textContent = f.max;
        var track = document.createElement('div'); track.className = 'ukr-range-track';
        var fill = document.createElement('div'); fill.className = 'ukr-range-fill';
        track.appendChild(fill);
        var a = document.createElement('input'); a.type = 'range'; a.min = f.min; a.max = f.max;
        a.value = cur && cur.range ? cur.range[0] : f.min;
        var b = document.createElement('input'); b.type = 'range'; b.min = f.min; b.max = f.max;
        b.value = cur && cur.range ? cur.range[1] : f.max;
        var sync = function () {
          var v0 = +a.value, v1 = +b.value;
          if (v0 > v1) { var t2 = v0; v0 = v1; v1 = t2; }
          fill.style.left = ((v0 - f.min) / (f.max - f.min) * 100) + '%';
          fill.style.width = ((v1 - v0) / (f.max - f.min) * 100) + '%';
          if (v0 === f.min && v1 === f.max) delete state.quick[f.field];
          else state.quick[f.field] = { range: [v0, v1] };
          draw();
        };
        a.addEventListener('input', sync);
        b.addEventListener('input', sync);
        wrap.appendChild(lo); wrap.appendChild(track); wrap.appendChild(hi);
        el.appendChild(wrap); el.appendChild(a); el.appendChild(b);

        /* the two native inputs only expose 9px thumbs, which is unusable once the
           dashboard is scaled down: make the visible track itself clickable and
           draggable. Moving the nearer handle updates the fill live and redraws once,
           on pointerup, so the rebuild does not kill the drag. */
        var dragging = null;
        function applyFraction(fx) {
          var v0 = +a.value, v1 = +b.value;
          var val = Math.round(f.min + Math.min(1, Math.max(0, fx)) * (f.max - f.min));
          if (dragging === 'lo') { v0 = Math.min(val, v1); a.value = v0; }
          else { v1 = Math.max(val, v0); b.value = v1; }
          fill.style.left = ((v0 - f.min) / (f.max - f.min) * 100) + '%';
          fill.style.width = ((v1 - v0) / (f.max - f.min) * 100) + '%';
          if (v0 === f.min && v1 === f.max) delete state.quick[f.field];
          else state.quick[f.field] = { range: [v0, v1] };
        }
        track.addEventListener('pointerdown', function (ev) {
          var r = track.getBoundingClientRect();
          var fx = (ev.clientX - r.left) / (r.width || 1);
          var val = f.min + fx * (f.max - f.min);
          dragging = Math.abs(val - +a.value) <= Math.abs(val - +b.value) ? 'lo' : 'hi';
          if (track.setPointerCapture) { try { track.setPointerCapture(ev.pointerId); } catch (e) {} }
          applyFraction(fx);
          ev.preventDefault();
        });
        track.addEventListener('pointermove', function (ev) {
          if (!dragging) return;
          var r = track.getBoundingClientRect();
          applyFraction((ev.clientX - r.left) / (r.width || 1));
        });
        function endDrag() {
          if (!dragging) return;
          dragging = null;
          draw();
        }
        track.addEventListener('pointerup', endDrag);
        track.addEventListener('pointercancel', endDrag);
        track.style.cursor = 'pointer';
      } else {
        var btn = document.createElement('button');
        btn.className = 'ukr-filter-btn';
        var label = cur && cur.set ? Object.keys(cur.set).join(', ') : '(All)';
        btn.innerHTML = '<span>' + esc(label) + '</span><i class="ukr-caret"></i>';
        var menu = document.createElement('div');
        menu.className = 'ukr-filter-menu';
        menu.addEventListener('click', function (ev) { ev.stopPropagation(); });
        var all = document.createElement('label');
        all.className = 'ukr-opt';
        all.innerHTML = '<input type="checkbox" ' + (!cur ? 'checked' : '') + '> (All)';
        all.querySelector('input').addEventListener('change', function () {
          delete state.quick[f.field];
          draw();
        });
        menu.appendChild(all);
        members.forEach(function (m) {
          var row = document.createElement('label');
          row.className = 'ukr-opt';
          var on = cur && cur.set && cur.set[m];
          row.innerHTML = '<input type="checkbox" ' + (on ? 'checked' : '') + '> ' + esc(m);
          row.querySelector('input').addEventListener('change', function (ev) {
            var st = state.quick[f.field];
            if (!st || !st.set) st = state.quick[f.field] = { set: {} };
            if (ev.target.checked) st.set[m] = 1; else delete st.set[m];
            if (!Object.keys(st.set).length) delete state.quick[f.field];
            draw();
          });
          menu.appendChild(row);
        });
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var open = menu.classList.contains('open');
          Array.prototype.forEach.call(document.querySelectorAll('.ukr-filter-menu.open'), function (n) {
            n.classList.remove('open');
            if (n.parentElement) n.parentElement.classList.remove('is-open');
          });
          if (!open) { menu.classList.add('open'); el.classList.add('is-open'); }
          else { el.classList.remove('is-open'); }
        });
        document.addEventListener('click', function () {
          menu.classList.remove('open');
          el.classList.remove('is-open');
        });
        el.appendChild(btn);
        el.appendChild(menu);
      }
      return el;
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && (state.cross || Object.keys(state.quick).length)) {
        state.cross = null; state.quick = {}; draw();
      }
    });
    window.addEventListener('resize', scaleCanvas);
    document.addEventListener('fullscreenchange', scaleCanvas);
    draw();
    /* a panel is often built while its frame is still hidden or mid-transition, so the
       first measure lands at 1:1 and the dashboard overflows or floats small. Measure
       again once the frame has its real size, whatever mounted us and whenever. */
    setTimeout(scaleCanvas, 250);
    setTimeout(scaleCanvas, 1200);
    if (window.ResizeObserver) {
      var lastW = -1, lastH = -1;
      new ResizeObserver(function () {
        var w = root.clientWidth || 0;
        var h = root.parentNode ? root.parentNode.clientHeight : 0;
        if (w === lastW && h === lastH) return;
        lastW = w; lastH = h;
        if (w > 0) scaleCanvas();
      }).observe(root);
    }
    root.ukrail = { redraw: draw, state: state };
  }

  window.UKRAIL = {
    register: register,
    spec: function (id) { return REGISTRY[id] || null; },
    mountAll: function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-ukrail-dashboard]'), function (el) {
        if (el.getAttribute('data-ukrail-mounted')) return;   /* idempotent: safe to call twice */
        var spec = REGISTRY[el.getAttribute('data-ukrail-dashboard')];
        if (!spec) return;
        el.setAttribute('data-ukrail-mounted', '1');
        build(el, spec);
      });
    },
    data: DATA,
    fields: FIELDS,
    measure: measureValue,
    fmt: fmt
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.UKRAIL.mountAll);
  else window.UKRAIL.mountAll();
})();

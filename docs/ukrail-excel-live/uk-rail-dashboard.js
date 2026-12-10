/* UK National Rail - Executive BI Dashboard (live HTML/SVG renderer).
   Recreates sheet 01_Dashboard of 1-UK_Train_Rides_Excel_Dashboard.xlsx with working
   slicers. Everything is local: no network, no build step, no dependencies.

   Usage:
     <script src="data/uk-rail-data.js"></script>
     <script src="uk-rail-engine.js"></script>
     <script src="uk-rail-charts.js"></script>
     <script src="uk-rail-dashboard.js"></script>
     <script>UKRailDashboard.mount(document.getElementById('dash'));</script>
*/
(function (root) {
  'use strict';
  var E = root.UKRailEngine, CH = root.UKRailCharts, DATA = root.UKRailDashboardData;
  var SCRIPT_BASE = (function () {
    var sc = document.currentScript;
    return sc && sc.src ? sc.src.replace(/[^\/]*$/, '') : '';
  })();

  /* ---- geometry taken from the workbook (column widths, row heights, chart anchors) ---- */
  var W = 2025.1, H = 925.33;
  var COLX = { A: 0, B: 42.86, C: 250.64, D: 265.3, E: 411.95, F: 558.6, G: 705.25, H: 851.9,
               I: 998.55, J: 1145.2, K: 1291.85, L: 1438.5, M: 1585.15, N: 1731.8, O: 1878.45, P: 2025.1 };
  var ROWY = { 1: 0, 2: 22.67, 3: 45.33, 4: 56, 5: 77.33, 6: 88, 7: 104, 8: 120, 9: 136, 10: 152,
               11: 168, 12: 184, 13: 200, 14: 216, 15: 232, 16: 248, 17: 264, 18: 280, 19: 296,
               20: 312, 21: 328, 22: 344, 23: 360, 24: 376, 25: 392, 26: 402.67, 27: 416, 28: 429.33,
               44: 685.33, 45: 693.33, 59: 917.33, 60: 925.33 };
  var CHARTS = {
    chart1: { x: 1443.53, y: 165.73, w: 568.33, h: 256.53 },
    chart2: { x: 1445.4, y: 430.33, w: 567, h: 254 },
    chart3: { x: 266.33, y: 694.33, w: 1745.47, h: 233.4 },
    chart4: { x: 863.93, y: 431.47, w: 564.13, h: 254.07 },
    chart5: { x: 865.2, y: 160.2, w: 563.2, h: 255.8 },
    chart6: { x: 266.13, y: 430.27, w: 582.67, h: 254.07 },
    chart7: { x: 266.27, y: 161.07, w: 581.93, h: 254.93 }
  };
  var NAV = ['02_Data_Transactions', '03_Pivot_Revenue_Class', '04_Pivot_Daily_Revenue',
             '05_Pivot_Journey_Status', '06_Pivot_Delay_Reason', '07_Pivot_Hourly_Demand',
             '08_Pivot_Lead_Time', '09_Pivot_Class_Share'];
  var NAV_Y = [376, 448, 519.98, 592, 663.99, 736, 808, 884];
  var KPI = [
    { label: 'REVENUE', color: '#ffc000', fmt: '\u00a3#,##0', key: 'revenue' },
    { label: 'JOURNEYS', color: '#40b2ed', fmt: '#,##0', key: 'journeys' },
    { label: 'ON-TIME RATE', color: '#3ecf8e', fmt: '0.0%', key: 'onTimeRate' },
    { label: 'CANCELLATION RATE', color: '#ff6b6b', fmt: '0.0%', key: 'cancellationRate' },
    { label: 'AVG DELAY / TRAIN', color: '#e879c6', fmt: '0.0" min"', key: 'avgDelay' },
    { label: 'REFUND REQUEST RATE', color: '#a98bff', fmt: '0.0%', key: 'refundRate' }
  ];
  var COL = { '01_Dashboard': '#070c18' };

  function div(cls, style, parent) {
    var d = document.createElement('div');
    if (cls) d.className = cls;
    if (style) for (var k in style) d.style[k] = style[k];
    if (parent) parent.appendChild(d);
    return d;
  }
  function box(x, y, w, h) {
    return { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' };
  }
  function merge(a, b) { var o = {}; for (var k in a) o[k] = a[k]; for (var k in b) o[k] = b[k]; return o; }

  /* ---------- derived figures (mirrors the sheet's helper blocks on 01_Dashboard) ---------- */
  function figures(r) {
    var n = r.rows || 0, rev = r.revenue || 0;
    var f = {
      revenue: rev, journeys: n,
      onTimeRate: n ? r.onTime / n : 0,
      cancellationRate: n ? r.cancelled / n : 0,
      avgDelay: r.delayCount ? r.delaySum / r.delayCount : 0,
      refundRate: n ? r.refunds / n : 0
    };
    // chart1 - share of revenue / share of tickets by class
    f.classShare = DATA.dict.class.map(function (c, i) {
      return { revenue: rev ? r.classRev[i] / rev : 0, tickets: n ? r.classTickets[i] / n : 0 };
    });
    // chart2 - average price by days booked in advance (buckets 0..6)
    f.advance = [];
    for (var d = 0; d < 7; d++) f.advance.push(r.advCount[d] ? r.advPrice[d] / r.advCount[d] : 0);
    f.advanceAvg = f.advance.reduce(function (a, b) { return a + b; }, 0) / 7;
    // chart3 - April daily revenue, cumulative mean, best/weakest
    f.april = Array.prototype.slice.call(r.april);
    var run = 0;
    f.aprilAvg = f.april.map(function (v, i) { run += v; return run / (i + 1); });
    var maxD = Math.max.apply(null, f.april), minD = Math.min.apply(null, f.april);
    f.aprilBest = f.april.map(function (v) { return v === maxD ? v : 0; });
    f.aprilWorst = f.april.map(function (v) { return v === minD ? v : 0; });
    // chart4 - journey status
    f.status = Array.prototype.slice.call(r.status);
    // chart5 - average delay by reason, sorted ascending (sheet sorts with RANK + LARGE tie-break)
    var reasons = [];
    DATA.dict.delayReason.forEach(function (name, i) {
      if (name === 'None' || !r.reasonCount[i]) return;
      reasons.push({ name: name, value: r.reasonSum[i] / r.reasonCount[i], i: i });
    });
    reasons.sort(function (a, b) { return a.value - b.value || a.i - b.i; });
    f.reasons = reasons;
    f.reasonsAvg = reasons.length ? reasons.reduce(function (a, b) { return a + b.value; }, 0) / reasons.length : 0;
    // pivot grand totals (true weighted means, as Excel's Grand Total row shows them)
    var ps = 0, pc = 0, k;
    for (k = 0; k < 7; k++) { ps += r.advPrice[k]; pc += r.advCount[k]; }
    f.priceMean = pc ? ps / pc : 0;
    var rs = 0, rc = 0;
    DATA.dict.delayReason.forEach(function (name, i) {
      if (name === 'None') return;
      rs += r.reasonSum[i]; rc += r.reasonCount[i];
    });
    f.reasonMean = rc ? rs / rc : 0;
    // chart6 - transactions by hour
    f.hours = Array.prototype.slice.call(r.hours);
    f.hoursAvg = n / 24;
    var maxH = Math.max.apply(null, f.hours), minH = Math.min.apply(null, f.hours);
    f.hoursPeak = null; /* set below, once the second peak is known */
    f.hoursLow = f.hours.map(function (v) { return v === minH ? v : 0; });
    /* the two busiest hours are both peaks: 6am sits one journey behind the 6pm peak,
       and his workbook's own "Peak hour" column marks both (3112 at 06, 3113 at 18).
       Only the label was missing on the 6am point, so one Peak series carries both. */
    var peakIdx = f.hours.indexOf(maxH);
    var secondH = f.hours.slice().sort(function (a, b) { return b - a; })[1];
    var secondIdx = f.hours.indexOf(secondH);
    f.hoursPeak = f.hours.map(function (v, i) {
      return (i === peakIdx || i === secondIdx) ? v : 0;
    });
    // chart7 - revenue by class & ticket type, sorted descending (sheet order: class x Off-Peak/Anytime/Advance)
    var order = ['Off-Peak', 'Anytime', 'Advance'], combos = [];
    DATA.dict.class.forEach(function (c, ci) {
      order.forEach(function (ty) {
        var ti = DATA.dict.ticketType.indexOf(ty);
        combos.push({ label: c + ' \u00b7 ' + ty, value: r.comboRev[ci * DATA.dict.ticketType.length + ti], i: combos.length });
      });
    });
    combos.sort(function (a, b) { return b.value - a.value || a.i - b.i; });
    f.combos = combos;
    return f;
  }

  /* ---------- chart configurations (series colours / formats read from chart1..7.xml) ---------- */
  function chartCfg(id, f) {
    if (id === 'chart1') {
      return {
        title: 'Tickets vs revenue by class',
        kind: 'bar', dir: 'h', cats: DATA.dict.class.slice(),
        valAxis: { min: 0, max: 1, unit: 0.1, fmt: '0%' },
        gapWidth: 60, overlap: -5, legend: 'top', valTitle: 'Share of total', legendReverse: true,
        legendItems: [{ name: 'Tickets', color: '#ffb020' }, { name: 'Revenue', color: '#4c9aff' }],
        series: [
          { color: '#4c9aff', values: f.classShare.map(function (c) { return c.revenue; }),
            label: { fmt: '0.0%', color: '#ffffff', weight: 700, size: 12, pos: 'outEnd' } },
          { color: '#ffb020', values: f.classShare.map(function (c) { return c.tickets; }),
            label: { fmt: '0.0%', color: '#ffffff', weight: 700, size: 12, pos: 'outEnd' } }
        ]
      };
    }
    if (id === 'chart2') {
      var maxA = Math.max.apply(null, f.advance), minA = Math.min.apply(null, f.advance);
      return {
        title: 'Average ticket price by days booked',
        kind: 'line', cats: ['0', '1', '2', '3', '4', '5', '6'],
        valAxis: { min: 0, max: 35, unit: 5, fmt: '\u00a30' },
        legend: 'bottom', catTitle: 'Days booked in advance', valTitle: 'Average price (\u00a3)',
        legendItems: [{ name: 'Average ticket price', color: '#4c9aff', kind: 'area' },
                      { name: 'Average', color: '#7e9ac4', kind: 'line' }],
        valueSeries: [
          { kind: 'area', color: '#4c9aff', fill: '#4c9aff', fillOpacity: 0.5, width: 2.5, values: f.advance },
          { kind: 'line', line: false, color: '#ffb020', values: f.advance.map(function (v) { return v === maxA ? v : 0; }),
            label: { fmt: '"Highest \u00a3"0.00" \u25bc";;', color: '#ffb020', weight: 700, size: 12, pos: 't' } },
          { kind: 'line', line: false, color: '#2ed3b7', values: f.advance.map(function (v) { return v === minA ? v : 0; }),
            label: { fmt: '"\u25b2 Lowest \u00a3"0.00;;', color: '#2ed3b7', weight: 700, size: 12, pos: 't' } },
          { kind: 'line', color: '#7e9ac4', width: 1, values: f.advance.map(function () { return f.advanceAvg; }) }
        ]
      };
    }
    if (id === 'chart3') {
      var cats3 = [], i;
      for (i = 1; i <= 30; i++) cats3.push((i < 10 ? '0' : '') + i);
      return {
        title: 'Daily revenue and 7-day trend \u00b7 April 2024',
        kind: 'line', cats: cats3,
        valAxis: { min: 0, fmt: '\u00a3#,##0' },
        legend: 'top', catTitle: 'Day of month (April 2024)', valTitle: 'Revenue (\u00a3)',
        legendItems: [{ name: 'Revenue', color: '#4c9aff', kind: 'line' },
                      { name: '7-day average (trailing)', color: '#e2ac55', kind: 'line' }],
        valueSeries: [
          { kind: 'line', color: '#4c9aff', width: 2.5, marker: { size: 6, color: '#4c9aff' }, values: f.april },
          { kind: 'line', color: '#e2ac55', width: 1.5, values: f.aprilAvg },
          { kind: 'line', line: false, color: '#2ed3b7', values: f.aprilBest,
            label: { fmt: '"Best day \u00a3"#,##0" \u25bc";;', color: '#2ed3b7', weight: 700, size: 12, pos: 't' } },
          { kind: 'line', line: false, color: '#f26b6b', values: f.aprilWorst,
            label: { fmt: '"\u25b2 Weakest \u00a3"#,##0;;', color: '#f26b6b', weight: 700, size: 12, pos: 't' } }
        ]
      };
    }
    if (id === 'chart4') {
      return {
        title: 'Journey Status Breakdown',
        kind: 'doughnut', hole: 58, legend: 'right',
        cats: ['Cancelled', 'Delayed', 'On Time'],
        colors: ['#f26b6b', '#ffb020', '#2ed3b7'],
        values: [f.status[2], f.status[1], f.status[0]]   // dict order is On Time, Delayed, Cancelled
      };
    }
    if (id === 'chart5') {
      return {
        title: 'Average delay by reason',
        kind: 'bar', dir: 'v', cats: f.reasons.map(function (x) { return x.name; }),
        valAxis: { min: 0, fmt: '0' }, valTitle: 'Average delay (min)', gapWidth: 60,
        series: [{
          colors: ['#ffb020', '#a9ccff', '#a9ccff', '#ffb020', '#ffb020'],
          color: '#ffb020',
          values: f.reasons.map(function (x) { return x.value; }),
          label: { fmt: '0" min"', color: '#ffffff', weight: 700, size: 12, pos: 'outEnd' }
        }],
        valueSeries: [{
          kind: 'line', color: '#7e9ac4', width: 1,
          values: f.reasons.map(function () { return f.reasonsAvg; }),
          label: { fmt: '"Average "0" min"', color: '#bfd3f2', weight: 400, size: 10.67, pos: 't' },
          labelIndex: 0
        }]
      };
    }
    if (id === 'chart6') {
      var cats6 = [];
      for (var hh = 0; hh < 24; hh++) cats6.push(String(hh));
      return {
        title: 'Hourly Transaction Trends',
        kind: 'line', cats: cats6,
        valAxis: { min: 0, fmt: '#,##0' },
        legend: 'bottom', catTitle: 'Hour of day (0-23)', valTitle: 'Transactions',
        legendItems: [{ name: 'Transactions', color: '#2ed3b7', kind: 'line' },
                      { name: 'Average', color: '#7e9ac4', kind: 'line' }],
        valueSeries: [
          { kind: 'line', color: '#2ed3b7', width: 2.25, marker: { size: 4, color: '#2ed3b7' }, values: f.hours },
          { kind: 'line', line: false, color: '#ffb020', values: f.hoursPeak,
            label: { fmt: '"Peak "#,##0" \u25bc";;', color: '#ffb020', weight: 700, size: 12, pos: 't' } },
          { kind: 'line', line: false, color: '#f26b6b', values: f.hoursLow,
            label: { fmt: '"\u25b2 Low "#,##0;;', color: '#f26b6b', weight: 700, size: 12, pos: 't' } },
          { kind: 'line', color: '#7e9ac4', width: 1, values: f.hours.map(function () { return f.hoursAvg; }) }
        ]
      };
    }
    return {
      title: 'Revenue by class & ticket type',
      kind: 'bar', dir: 'v', cats: f.combos.map(function (c) { return c.label; }),
      valAxis: { min: 0, fmt: '\u00a3#,##0' }, valTitle: 'Revenue (\u00a3)', gapWidth: 60,
      catRotate: -60, catAxisSize: 10.67,
      series: [{
        colors: ['#ffb020', '#a9ccff', '#a9ccff', '#a9ccff', '#a9ccff', '#a9ccff'], color: '#a9ccff',
        values: f.combos.map(function (c) { return c.value; }),
        label: { fmt: '\u00a3#,##0', color: '#ffffff', weight: 700, size: 12, pos: 'outEnd' }
      }]
    };
  }

  /* ---------- DOM ---------- */
  function mount(host, opts) {
    opts = opts || {};
    var t = E.decode(DATA);
    var filter = { class: 'All', ticketType: 'All', purchaseType: 'All', paymentMethod: 'All' };
    var listeners = [];

    var viewport = div('ukr-viewport', null, host);
    var scaler = div('ukr-scaler', null, viewport);
    var rootEl = div('ukr', null, scaler);

    // surfaces
    div('ukr-abs ukr-gutter', box(COLX.A, 0, COLX.B - COLX.A, H), rootEl);
    div('ukr-abs ukr-header', box(COLX.B, 0, W - COLX.B, ROWY[3]), rootEl);
    div('ukr-abs ukr-sidebar', box(COLX.B, ROWY[3], COLX.C - COLX.B, H - ROWY[3]), rootEl);
    div('ukr-abs ukr-subband', box(COLX.D, ROWY[4], W - COLX.D, ROWY[5] - ROWY[4]), rootEl);

    // title + logo
    var title = div('ukr-abs ukr-title', box(COLX.B, 0, W - COLX.B, ROWY[3]), rootEl);
    title.textContent = 'UK NATIONAL RAILWAYS   |   EXECUTIVE BI PERFORMANCE DASHBOARD';
    var logo = div('ukr-abs ukr-logo', box(479.7, 0.07, 95.6, 48.7), rootEl);
    var img = document.createElement('img');
    img.src = (opts.imgBase === undefined ? SCRIPT_BASE + 'img/' : opts.imgBase) + 'logo.jpeg';
    img.alt = '';
    logo.appendChild(img);

    var sub = div('ukr-abs ukr-subtitle', box(COLX.D, ROWY[4], W - COLX.D, ROWY[5] - ROWY[4]), rootEl);
    sub.textContent = '                                                                                                                      ' +
      'Source: UK National Rail dataset | Jan 1 \u2013 Apr 30, 2024 ';

    // KPI tiles
    var tileEls = [];
    KPI.forEach(function (k, i) {
      var x = COLX.D + i * 293.3;
      var tile = div('ukr-tile', box(x, ROWY[6], 293.3, ROWY[9] - ROWY[6]), rootEl);
      var lab = div('ukr-tile-label', { height: '16px' }, tile);
      lab.textContent = k.label;
      var val = div('ukr-tile-value', { height: '32px', color: k.color }, tile);
      tileEls.push(val);
    });

    // slicers
    var slicerEls = [];
    var SLICER_Y = [[6, 7], [10, 11], [14, 15], [18, 19]];
    DATA.slicers.forEach(function (s, i) {
      var yLab = ROWY[SLICER_Y[i][0]], yBtn = ROWY[SLICER_Y[i][1]];
      var wrap = div('ukr-slicer', box(COLX.B, yLab, COLX.C - COLX.B, 48), rootEl);
      var lab = div('ukr-slicer-label', { height: '16px' }, wrap);
      lab.textContent = s.label;
      var btn = div('ukr-slicer-btn', { position: 'absolute', top: '16px', left: '0', width: '100%', height: '32px' }, wrap);
      btn.setAttribute('role', 'button');
      btn.setAttribute('tabindex', '0');
      btn.setAttribute('aria-haspopup', 'listbox');
      var lbl = document.createElement('span');
      btn.appendChild(lbl);
      var caret = document.createElement('span');
      caret.className = 'ukr-caret';
      caret.textContent = '\u25be';
      btn.appendChild(caret);
      slicerEls.push({ spec: s, wrap: wrap, btn: btn, label: lbl });
    });

    // nav buttons + icons
    NAV.forEach(function (name, i) {
      var b = div('ukr-nav-btn', box(43.87, NAV_Y[i], 199, 48), rootEl);
      b.textContent = name;
      /* in the workbook these eight shapes are navigation buttons: each opens the
         sheet that holds its pivot. On the site they do the same, in the same place,
         instead of being painted shapes with nothing behind them. */
      if (opts.onNav) {
        b.classList.add('is-nav');
        b.setAttribute('role', 'button');
        b.setAttribute('tabindex', '0');
        b.setAttribute('aria-label', 'open ' + name.replace(/_/g, ' '));
        b.addEventListener('click', function (ev) { ev.stopPropagation(); opts.onNav(name); });
        b.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); opts.onNav(name); }
        });
      }
      var ic = div('ukr-nav-icon', box(3, NAV_Y[i] + 4, 40, 40), rootEl);
      var ii = document.createElement('img');
      ii.src = (opts.imgBase === undefined ? SCRIPT_BASE + 'img/' : opts.imgBase) + 'nav-' + name.slice(0, 2) + '.png';
      ii.alt = '';
      ic.appendChild(ii);
    });

    // charts
    var chartEls = {};
    Object.keys(CHARTS).forEach(function (id) {
      var c = CHARTS[id];
      var host2 = div('ukr-chart', box(c.x, c.y, c.w, c.h), rootEl);
      chartEls[id] = host2;
    });

    function paint() {
      var r = E.compute(t, DATA.dict, filter);
      var f = figures(r);
      KPI.forEach(function (k, i) { tileEls[i].textContent = E.format(f[k.key], k.fmt); });
      slicerEls.forEach(function (s) { s.label.textContent = filter[s.spec.key]; });
      Object.keys(CHARTS).forEach(function (id) {
        var host2 = chartEls[id], c = CHARTS[id];
        host2.innerHTML = '';
        var cfg = chartCfg(id, f);
        if (cfg.kind === 'doughnut') CH.doughnut(host2, cfg, c.w, c.h);
        else CH.cartesian(host2, cfg, c.w, c.h);
      });
      listeners.forEach(function (fn) { fn(getFilter(), f); });
    }

    function getFilter() { return merge(filter, {}); }

    /* ---- slicer menus ---- */
    var openMenu = null;
    function closeMenu() {
      if (openMenu) { openMenu.menu.remove(); openMenu.btn.setAttribute('aria-expanded', 'false'); openMenu = null; }
    }
    function openFor(s) {
      closeMenu();
      var menu = div('ukr-menu', {
        left: (COLX.B + 0) + 'px',
        top: (parseFloat(s.wrap.style.top) + 48) + 'px',
        width: (COLX.C - COLX.B) + 'px'
      }, rootEl);
      s.spec.options.forEach(function (opt, i) {
        if (i === 1) div('ukr-menu-sep', null, menu);
        var it = div('ukr-menu-item' + (filter[s.spec.key] === opt ? ' is-selected' : ''), null, menu);
        it.textContent = opt;
        it.setAttribute('role', 'option');
        it.addEventListener('click', function (ev) {
          ev.stopPropagation();
          filter[s.spec.key] = opt;
          closeMenu();
          paint();
          s.btn.focus();
        });
      });
      s.btn.setAttribute('aria-expanded', 'true');
      openMenu = { menu: menu, btn: s.btn };
    }

    slicerEls.forEach(function (s) {
      s.btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (openMenu && openMenu.btn === s.btn) { closeMenu(); return; }
        openFor(s);
      });
      s.btn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown') { ev.preventDefault(); openFor(s); }
        if (ev.key === 'Escape') closeMenu();
      });
    });
    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeMenu(); });

    /* ---- fit to container ---- */
    function fit() {
      if (opts.fit === false) { scaler.style.transform = 'none'; viewport.style.height = H + 'px'; return; }
      var avail = viewport.clientWidth || W;
      var k = avail / W;
      var dv = viewport.closest ? viewport.closest('.dview') : null;
      if (dv) {
        var chrome = viewport.getBoundingClientRect().top - dv.getBoundingClientRect().top;
        var hAvail = window.innerHeight - chrome - 44;
        if (hAvail > 160) k = Math.min(k, hAvail / H);
      }
      scaler.style.transform = 'scale(' + k + ')';
      viewport.style.height = (H * k) + 'px';
    }
    if (opts.fit !== false && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(fit).observe(viewport);
    }
    if (opts.fit !== false) window.addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', fit);

    paint();
    fit();

    return {
      element: rootEl,
      setFilter: function (key, value) { filter[key] = value; paint(); },
      setFilters: function (o) { for (var k in o) filter[k] = o[k]; paint(); },
      reset: function () { for (var k in filter) filter[k] = 'All'; paint(); },
      getFilter: getFilter,
      getFigures: function () { return figures(E.compute(t, DATA.dict, filter)); },
      onChange: function (fn) { listeners.push(fn); },
      refresh: paint,
      renderChart: function (id, hostEl, w, h) {
        var fg = figures(E.compute(t, DATA.dict, filter));
        var cfg = chartCfg(id, fg);
        hostEl.innerHTML = '';
        if (cfg.kind === 'doughnut') CH.doughnut(hostEl, cfg, w, h);
        else CH.cartesian(hostEl, cfg, w, h);
        return cfg;
      },
      destroy: function () { if (viewport.parentNode) viewport.parentNode.removeChild(viewport); }
    };
  }

  root.UKRailDashboard = { mount: mount, width: W, height: H };
})(typeof self !== 'undefined' ? self : this);

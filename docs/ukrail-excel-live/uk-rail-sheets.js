/* UK Rail workbook sheets - pivot pages 02..09, same look as the Excel tabs.
   Requires data/uk-rail-data.js, uk-rail-engine.js, uk-rail-charts.js, uk-rail-dashboard.js */
(function (root) {
  'use strict';

  var D = null, FIGS = null;

  function dash() {
    if (D) return D;
    var host = document.createElement('div');
    host.className = 'ukr-mount-offscreen';
    document.body.appendChild(host);
    D = root.UKRailDashboard.mount(host, { fit: false, imgBase: 'img/' });
    FIGS = D.getFigures();
    return D;
  }

  function f() { dash(); return FIGS; }
  function dict() { return root.UKRailDashboardData.dict; }

  function int(v) { return String(Math.round(v)); }
  function dec(v, n) { return v.toFixed(n); }
  function pct(v, n) { return (v * 100).toFixed(n) + '%'; }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* cols: [head1, head2, ...]; rows: [[label, v1, v2, ...], ...]; opts.total: [label, v1, ...] */
  function pivot(cols, rows, opts) {
    opts = opts || {};
    var t = el('table', 'ukr-pivot');
    var thead = el('thead');
    /* Excel puts a corner row above the column headers on a pivot that has a column
       field: the value field's name on the left, "Column Labels" beside it */
    if (opts.corner) {
      var cr = el('tr', 'corner');
      cr.appendChild(el('th', 'k', opts.corner[0]));
      cr.appendChild(el('th', 'v cornerlab', opts.corner[1]));
      thead.appendChild(cr);
    }
    var tr = el('tr');
    cols.forEach(function (c, i) { tr.appendChild(el('th', i === 0 ? 'k' : 'v', c)); });
    thead.appendChild(tr); t.appendChild(thead);
    var tb = el('tbody');
    rows.forEach(function (r) {
      var row = el('tr');
      r.forEach(function (v, i) { row.appendChild(el('td', i === 0 ? 'k' : 'v', v)); });
      tb.appendChild(row);
    });
    if (opts.total) {
      var tt = el('tr', 'total');
      opts.total.forEach(function (v, i) { tt.appendChild(el('td', i === 0 ? 'k' : 'v', v)); });
      tb.appendChild(tt);
    }
    t.appendChild(tb);
    return t;
  }

  function page(title, sub, tableEl, chartId, chartW, chartH) {
    var wrap = el('div', 'ukr-sheet');
    var head = el('div', 'ukr-sheet-head');
    head.appendChild(el('div', 'ukr-sheet-title', title));
    if (sub) head.appendChild(el('div', 'ukr-sheet-sub', sub));
    wrap.appendChild(head);
    var body = el('div', 'ukr-sheet-body');
    var left = el('div', 'ukr-sheet-table');
    left.appendChild(tableEl);
    body.appendChild(left);
    var right = el('div', 'ukr-sheet-chart');
    body.appendChild(right);
    wrap.appendChild(body);
    if (chartId) {
      var d = dash();
      var w = chartW || 900, h = chartH || 470;
      right.style.width = w + 'px';
      right.style.height = h + 'px';
      d.renderChart(chartId, right, w, h);
    }
    return wrap;
  }

  var NAMES = {
    '01_Dashboard': '01_Dashboard',
    '02_Data_Transactions': '02_Data_Transactions',
    '03_Pivot_Revenue_Class': '03_Pivot_Revenue_Class',
    '04_Pivot_Daily_Revenue': '04_Pivot_Daily_Revenue',
    '05_Pivot_Journey_Status': '05_Pivot_Journey_Status',
    '06_Pivot_Delay_Reason': '06_Pivot_Delay_Reason',
    '07_Pivot_Hourly_Demand': '07_Pivot_Hourly_Demand',
    '08_Pivot_Lead_Time': '08_Pivot_Lead_Time',
    '09_Pivot_Class_Share': '09_Pivot_Class_Share'
  };
  var ORDER = ['01_Dashboard', '02_Data_Transactions', '03_Pivot_Revenue_Class',
    '04_Pivot_Daily_Revenue', '05_Pivot_Journey_Status', '06_Pivot_Delay_Reason',
    '07_Pivot_Hourly_Demand', '08_Pivot_Lead_Time', '09_Pivot_Class_Share'];

  /* ---- 02: raw data ---- */
  function sheet02() {
    var cols = ['Transaction ID', 'Date of Purchase', 'Time of Purchase', 'Purchase Type',
      'Payment Method', 'Railcard', 'Ticket Class', 'Ticket Type', 'Price', 'Departure Station'];
    var t = el('table', 'ukr-pivot ukr-raw');
    var thead = el('thead'), tr = el('tr');
    cols.forEach(function (c) { tr.appendChild(el('th', 'v', c)); });
    thead.appendChild(tr); t.appendChild(thead);
    var tb = el('tbody'), tbody = el('tbody');
    t.appendChild(tbody);
    var rows = null;
    try { rows = rowsOf(400); } catch (e) { rows = null; }
    if (rows) {
      rows.forEach(function (r) {
        var tr2 = el('tr');
        r.forEach(function (v) { tr2.appendChild(el('td', 'v', v)); });
        tbody.appendChild(tr2);
      });
    } else {
      var tr3 = el('tr');
      var td = el('td', 'v', 'Dataset is delivered as data/uk-rail-data.js (31,653 rows).');
      td.colSpan = cols.length;
      tr3.appendChild(td);
      tbody.appendChild(tr3);
    }
    var wrap = el('div', 'ukr-sheet');
    var head = el('div', 'ukr-sheet-head');
    head.appendChild(el('div', 'ukr-sheet-title', '02_Data_Transactions'));
    head.appendChild(el('div', 'ukr-sheet-sub', rows
      ? 'first ' + rows.length + ' of 31,653 rows, all ten columns, in the workbook order. Transaction ID, purchase date and time, railcard and departure station are the workbook values.'
      : '31,653 rows, 10 columns. Rows are not shown on this page: the dataset ships as data/uk-rail-data.js and is read by the dashboard and pivot pages.'));
    wrap.appendChild(head);
    wrap.appendChild(t);
    return wrap;
  }

  function rowsOf(n) {
    var p = root.UKRailDashboardData, E = root.UKRailEngine;
    if (!E || !E.decode) return null;
    var dec = E.decode(p), d = p.dict, out = [];
    var pbase = Date.parse((p.meta.purchaseDayBase || '2023-01-01') + 'T00:00:00Z');
    var ids = p.ids ? p.ids.split('|') : null;
    var m = Math.min(n, dec.n);
    for (var i = 0; i < m; i++) {
      var pd = new Date(pbase + dec.pdate[i] * 86400000).toISOString().slice(0, 10);
      var hh = ('0' + dec.phour[i]).slice(-2), mm = ('0' + dec.pmin[i]).slice(-2);
      out.push([
        ids && ids[i] ? ids[i] : 'TXN-' + ('000000' + (i + 1)).slice(-6),
        pd,
        hh + ':' + mm,
        d.purchaseType[dec.pur[i]],
        d.paymentMethod[dec.pay[i]],
        d.railcard[dec.rail[i]] || '\u2014',
        d.class[dec.cls[i]],
        d.ticketType[dec.typ[i]],
        '\u00a3' + dec.price[i],
        d.station[dec.stn[i]] || '\u2014'
      ]);
    }
    return out;
  }

  /* ---- 03: revenue by class and ticket type ---- */
  function sheet03() {
    var fig = f(), map = {};
    fig.combos.forEach(function (c) {
      var parts = c.label.split(' \u00b7 ');
      map[parts[0] + '|' + parts[1]] = c.value;
    });
    var rows = ['First Class', 'Standard'], cols = ['Advance', 'Anytime', 'Off-Peak'];
    var body = [], tot = ['Grand Total'], colSum = [0, 0, 0], grand = 0;
    rows.forEach(function (r) {
      var line = [r], rt = 0;
      cols.forEach(function (c, i) {
        var v = map[r + '|' + c] || 0;
        line.push(int(v)); rt += v; colSum[i] += v;
      });
      line.push(int(rt)); grand += rt;
      body.push(line);
    });
    tot = tot.concat(colSum.map(int)).concat([int(grand)]);
    var t = pivot(['Row Labels'].concat(cols).concat(['Grand Total']), body,
      { total: tot, corner: ['Sum of Price', 'Column Labels'] });
    return page('03_Pivot_Revenue_Class', '', t, 'chart7');
  }

  /* ---- 04: daily revenue ---- */
  function sheet04() {
    var fig = f(), body = [], sum = 0;
    fig.april.forEach(function (v, i) {
      /* this sheet is the site's April view (the workbook's 04 pivot is January and
         only ten days deep), so the labels stay day-of-month under "April 2024" */
      var d = (i + 1 < 10 ? '0' : '') + (i + 1);
      body.push([d, int(v)]); sum += v;
    });
    var t = pivot(['Row Labels', 'Sum of Price'], body, { total: ['Grand Total', int(sum)] });
    return page('04_Pivot_Daily_Revenue', 'April 2024', t, 'chart3');
  }

  /* ---- 05: journey status ---- */
  function sheet05() {
    var fig = f(), d = dict(), body = [], sum = 0;
    fig.status.forEach(function (v, i) { body.push([d.status[i], int(v)]); sum += v; });
    /* the workbook's own row order on this pivot: Cancelled, Delayed, On Time */
    var ord = ['Cancelled', 'Delayed', 'On Time'];
    body.sort(function (a, b) {
      var i = ord.indexOf(a[0]), j = ord.indexOf(b[0]);
      return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
    });
    var t = pivot(['Row Labels', 'Count of Transaction ID'], body, { total: ['Grand Total', int(sum)] });
    return page('05_Pivot_Journey_Status', '', t, 'chart4');
  }

  /* ---- 06: delay reason ---- */
  function sheet06() {
    var fig = f(), body = [];
    var ORDER6 = ['Weather', 'Traffic', 'Technical Issue', 'Staffing', 'Signal Failure'];
    var byName = {};
    fig.reasons.forEach(function (r) { byName[r.name] = r.value; });
    ORDER6.forEach(function (name) {
      if (byName[name] === undefined) return;
      body.push([name, dec(byName[name], 2)]);
    });
    var t = pivot(['Row Labels', 'Average of Delay (Minutes)'], body,
      { total: ['Grand Total', dec(fig.reasonMean, 2)] });
    return page('06_Pivot_Delay_Reason', '', t, 'chart5');
  }

  /* ---- 07: hourly demand ---- */
  function sheet07() {
    var fig = f(), body = [], sum = 0;
    fig.hours.forEach(function (v, i) { body.push([String(i), int(v)]); sum += v; });
    var t = pivot(['Row Labels', 'Count of Transaction ID'], body, { total: ['Grand Total', int(sum)] });
    return page('07_Pivot_Hourly_Demand', '', t, 'chart6');
  }

  /* ---- 08: lead time ---- */
  function sheet08() {
    var fig = f(), body = [];
    fig.advance.forEach(function (v, i) { body.push([String(i), dec(v, 8)]); });
    var t = pivot(['Row Labels', 'Average of Price'], body,
      { total: ['Grand Total', dec(fig.priceMean, 8)] });
    return page('08_Pivot_Lead_Time', '', t, 'chart2');
  }

  /* ---- 09: class share ---- */
  function sheet09() {
    var fig = f(), d = dict(), body = [];
    fig.classShare.forEach(function (s, i) { body.push([d.class[i], pct(s.revenue, 2), pct(s.tickets, 2)]); });
    var t = pivot(['Row Labels', 'Revenue', 'Tickets'], body, { total: ['Grand Total', '100.00%', '100.00%'] });
    return page('09_Pivot_Class_Share', 'percent of column total', t, 'chart1');
  }

  var BUILD = {
    '02_Data_Transactions': sheet02,
    '03_Pivot_Revenue_Class': sheet03,
    '04_Pivot_Daily_Revenue': sheet04,
    '05_Pivot_Journey_Status': sheet05,
    '06_Pivot_Delay_Reason': sheet06,
    '07_Pivot_Hourly_Demand': sheet07,
    '08_Pivot_Lead_Time': sheet08,
    '09_Pivot_Class_Share': sheet09
  };

  root.UKRailSheets = {
    order: ORDER,
    names: NAMES,
    /* render a pivot sheet by tab name into el; returns the element or null */
    render: function (name, el2) {
      var build = BUILD[name];
      if (!build) return null;
      var node = build();
      el2.appendChild(node);
      return node;
    },
    /* every pivot table's numbers as plain data, for tests */
    figures: function () { return f(); }
  };
})(typeof self !== 'undefined' ? self : this);

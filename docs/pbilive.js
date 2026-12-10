/* The site's own live rebuild of the Power BI report's four chart pages.
   Layout, colours, page size and every decorative element come from the .pbix
   (pbi-live.json); the numbers come from this site's warehouse in the browser. */
(function () {
  'use strict';

  var LIVE = null, DB = null, bootP = null, HOST = null, PAGE = 0;
  var S = { filters: {}, hi: null };

  function vq(k) { return (window.__V && window.__V[k]) || '1'; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function attr(s) { return esc(s).replace(/'/g, '&#39;'); }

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

  var VIEW = [
    'CREATE VIEW v AS SELECT f.price AS price, f.lead_time_days AS lead, f.delay_minutes AS delay_minutes,',
    ' f.is_delayed AS is_delayed, f.is_cancelled AS is_cancelled,',
    ' CAST(substr(f.departure_time,1,2) AS INTEGER) AS dep_hour,',
    ' d.full_date AS jdate, d.month_num AS month_no, d.month_name AS month_name,',
    ' d.day_name AS day_name, d.day_of_week AS day_of_week,',
    " ds1.station_name || ' -> ' || ds2.station_name AS journey_route,",
    " replace(replace(replace(replace(replace(ds1.station_name || ' -> ' || ds2.station_name,",
    "  'London ', ''), 'Liverpool Lime Street', 'Liverpool'), 'Manchester Piccadilly', 'Manchester'),",
    "  'Birmingham New Street', 'Birmingham'), ' -> ', ' \u2192 ') AS route_short,",
    ' tp.ticket_class AS ticket_class, tp.ticket_type AS ticket_type, tp.railcard AS railcard,',
    ' tp.purchase_type AS purchase_type, tp.payment_method AS payment_method,',
    ' js.journey_status AS journey_status, js.reason_for_delay AS reason_for_delay,',
    ' js.refund_request AS refund_request,',
    " CASE WHEN f.delay_minutes <= 0 THEN NULL WHEN f.delay_minutes <= 15 THEN '1\u201315 min'",
    "  WHEN f.delay_minutes <= 30 THEN '16\u201330 min' WHEN f.delay_minutes <= 60 THEN '31\u201360 min'",
    "  WHEN f.delay_minutes <= 120 THEN '61\u2013120 min' ELSE '120+ min' END AS delay_bucket",
    'FROM fact_journeys f',
    'JOIN dim_date d ON d.date_key = f.journey_date_key',
    'JOIN dim_station ds1 ON ds1.station_key = f.departure_station_key',
    'JOIN dim_station ds2 ON ds2.station_key = f.arrival_station_key',
    'JOIN dim_ticket_payment tp ON tp.ticket_payment_key = f.ticket_payment_key',
    'JOIN dim_journey_status js ON js.journey_status_key = f.journey_status_key'
  ].join('\n');

  function boot() {
    if (bootP) return bootP;
    bootP = Promise.all([
      lib(),
      gunzip('railway.sqlite.gz?v=' + vq('dbgz')),
      fetch('pbi-live.json?v=' + vq('pbi-live.json')).then(function (r) { return r.json(); })
    ]).then(function (a) {
      DB = new a[0].Database(a[1]);
      DB.exec(VIEW);
      LIVE = a[2];
      return LIVE;
    });
    return bootP;
  }

  function rows(sql, args) {
    var st = DB.prepare(sql);
    if (args && args.length) st.bind(args);
    var out = [];
    while (st.step()) out.push(st.getAsObject());
    st.free();
    return out;
  }

  /* ---------- column -> SQL name ---------- */
  var COL = {
    'Fact_Rides.Journey Status': 'journey_status', 'Fact_Rides.Ticket Class': 'ticket_class',
    'Fact_Rides.Ticket Type': 'ticket_type', 'Fact_Rides.Railcard': 'railcard',
    'Fact_Rides.Purchase Type': 'purchase_type', 'Fact_Rides.Payment Method': 'payment_method',
    'Fact_Rides.Reason for Delay': 'reason_for_delay', 'Fact_Rides.Departure Hour': 'dep_hour',
    'Fact_Rides.Journey Route': 'journey_route', 'Fact_Rides.Route Short': 'route_short',
    'Fact_Rides.Delay Bucket': 'delay_bucket', 'Fact_Rides.Month': 'month_name',
    'Dim_Date.Date': 'jdate', 'Dim_Date.Day Name': 'day_name'
  };

  /* ---------- measures ---------- */
  var M = {
    'Total Rides': { sql: 'COUNT(*)', kind: 'n' },
    'Total Tickets': { sql: 'COUNT(*)', kind: 'n' },
    'Total Revenue': { sql: 'SUM(price)', kind: 'money' },
    'Avg Ticket Price': { sql: 'AVG(price)', kind: 'money1' },
    'Avg Daily Revenue': { sql: 'SUM(price) * 1.0 / NULLIF(COUNT(DISTINCT jdate), 0)', kind: 'money3' },
    'Delayed Rides': { sql: 'SUM(is_delayed)', kind: 'n' },
    'Cancelled Rides': { sql: 'SUM(is_cancelled)', kind: 'n' },
    'Disrupted Rides': { sql: 'SUM(is_delayed) + SUM(is_cancelled)', kind: 'n' },
    'Refund Requests': { sql: "SUM(CASE WHEN refund_request = 'Yes' THEN 1 ELSE 0 END)", kind: 'n' },
    'On Time %': { sql: "SUM(CASE WHEN journey_status = 'On Time' THEN 1 ELSE 0 END) * 1.0 / COUNT(*)", kind: 'pct2' },
    'Delayed %': { sql: 'SUM(is_delayed) * 1.0 / COUNT(*)', kind: 'pct2' },
    'Cancelled %': { sql: 'SUM(is_cancelled) * 1.0 / COUNT(*)', kind: 'pct2' },
    'Disrupted %': { sql: '(SUM(is_delayed) + SUM(is_cancelled)) * 1.0 / COUNT(*)', kind: 'pct2' },
    'Refund Rate': { sql: "SUM(CASE WHEN refund_request = 'Yes' THEN 1 ELSE 0 END) * 1.0 / COUNT(*)", kind: 'pct2' },
    'Refund Rate (Disrupted)': {
      sql: "SUM(CASE WHEN refund_request = 'Yes' AND journey_status IN ('Delayed','Cancelled') THEN 1 ELSE 0 END) * 1.0 / NULLIF(SUM(is_delayed) + SUM(is_cancelled), 0)",
      kind: 'pct2'
    },
    'Railcard Usage %': { sql: "SUM(CASE WHEN railcard <> 'None' THEN 1 ELSE 0 END) * 1.0 / COUNT(*)", kind: 'pct2' },
    'Online Share %': { sql: "SUM(CASE WHEN purchase_type = 'Online' THEN 1 ELSE 0 END) * 1.0 / COUNT(*)", kind: 'pct2' },
    'Max Days in Advance': { sql: 'MAX(lead)', kind: 'n' },
    'Same-Day Booking %': { sql: 'SUM(CASE WHEN lead = 0 THEN 1 ELSE 0 END) * 1.0 / COUNT(*)', kind: 'pct1' },
    'Avg Days in Advance': { sql: 'AVG(lead)', kind: 'dec1' },
    'Early Booking %': { sql: 'SUM(CASE WHEN lead >= 7 THEN 1 ELSE 0 END) * 1.0 / COUNT(*)', kind: 'pct0' },
    'Delay Bucket Rides': { sql: 'COUNT(*)', kind: 'n', extra: "journey_status = 'Delayed' AND delay_minutes > 0" }
  };

  /* the .pbix stores font sizes in points; the canvas is laid out in pixels */
  var PT = 1.2;
  function px(v, dflt) {
    var n = Number(v);
    if (!isFinite(n) || n <= 0) n = dflt;
    return Math.round(n * PT);
  }
  function off(x) { return x === false || x === 'false' || x === 0 || x === '0'; }
  function cl(v, dflt, max) { return Math.min(px(v, dflt), max); }

  function fmt(kind, v) {
    if (v === null || v === undefined || (typeof v === 'number' && isNaN(v))) return '\u2014';
    v = Number(v);
    switch (kind) {
      case 'pct0': return (v * 100).toFixed(0) + '%';
      case 'pct1': return (v * 100).toFixed(1) + '%';
      case 'pct2': return (v * 100).toFixed(2) + '%';
      case 'dec1': return v.toFixed(1);
      case 'money': return Math.abs(v) >= 1000 ? '\u00a3' + (v / 1000).toFixed(2) + 'K' : '\u00a3' + v.toFixed(2);
      case 'money1': return Math.abs(v) >= 1000 ? '\u00a3' + (v / 1000).toFixed(2) + 'K' : '\u00a3' + v.toFixed(1);
      case 'money3': return Math.abs(v) >= 1000 ? '\u00a3' + (v / 1000).toFixed(3) + 'K' : '\u00a3' + v.toFixed(3);
      case 'n': return String(Math.round(v));
      default: return String(v);
    }
  }

  /* ---------- filters ---------- */
  function where(except) {
    var parts = ['1=1'], args = [];
    Object.keys(S.filters).forEach(function (k) {
      if (except && except.indexOf(k) >= 0) return;
      var f = S.filters[k];
      if (f && f.length) {
        parts.push(COL[k] + ' IN (' + f.map(function () { return '?'; }).join(',') + ')');
        f.forEach(function (v) { args.push(v); });
      }
    });
    return { sql: parts.join(' AND '), args: args };
  }

  function filterActive(k) { return !!(S.filters[k] && S.filters[k].length); }

  function toggle(k, v) {
    /* a click on empty space inside a chart can arrive with no member; an empty
       member would filter the page down to nothing, so it is ignored */
    if (v === undefined || v === null || v === '' || v === 'undefined' || v === 'null') return;
    var cur = S.filters[k] || [];
    var i = cur.indexOf(v);
    if (i >= 0) cur.splice(i, 1); else cur.push(v);
    if (cur.length) S.filters[k] = cur; else delete S.filters[k];
    render();
  }

  function resetAll() { S.filters = {}; S.hi = null; render(); }

  /* ---------- page shell ---------- */
  function page() { return LIVE.pages[PAGE]; }

  function render() {
    if (!HOST) return;
    var p = page();
    var canvas = HOST.querySelector('#lvcanvas');
    canvas.style.width = p.w + 'px';
    canvas.style.height = p.h + 'px';
    canvas.innerHTML = '';
    fit();
    p.visuals.forEach(function (v) {
      /* one broken visual must not abort the whole page: the chips and the Reset
         button are updated after this loop, and they are the way back */
      try { canvas.appendChild(drawVisual(v, p)); } catch (err) { if (window.console) console.error('visual', v.id || '', err); }
    });
    requestAnimationFrame(function () { resizePlots(canvas); fitText(canvas); });
    // chips
    var bar = HOST.querySelector('#lvchips');
    var keys = Object.keys(S.filters);
    bar.innerHTML = keys.length
      ? keys.map(function (k) {
          return '<span class="lvchip">' + esc(k) + ': <b>' + esc(S.filters[k].join(', ')) + '</b>' +
            '<button type="button" data-clr="' + attr(k) + '">\u00d7</button></span>';
        }).join('') + '<button class="lvchip-x" type="button" data-clr-all="1">clear all</button>'
      : '<span class="lvchip quiet">nothing filtered: the whole table</span>';
    bar.querySelectorAll('[data-clr]').forEach(function (b) {
      b.addEventListener('click', function () { delete S.filters[b.getAttribute('data-clr')]; render(); });
    });
    var all = bar.querySelector('[data-clr-all]');
    if (all) all.addEventListener('click', function () { S.filters = {}; render(); });
    var rb = HOST.querySelector('#lvreset');
    if (rb) {
      rb.classList.toggle('is-on', keys.length > 0);
      rb.disabled = keys.length === 0;   /* nothing to clear: the button reads as inactive */
    }
    var note = HOST.querySelector('#lvtopnote');
    if (note) note.textContent = keys.length
      ? 'cross-filtered: ' + keys.length + ' selection' + (keys.length > 1 ? 's' : '')
      : 'original view';
  }

  function resizePlots(root) {
    if (!window.Plotly || !Plotly.Plots) return;
    root.querySelectorAll('.lvplot').forEach(function (d) {
      if (d._fullLayout) { try { Plotly.Plots.resize(d); } catch (e) { } }
    });
  }

  function fitText(root) {
    root.querySelectorAll('.lvtxt').forEach(function (el) {
      var host = el.parentNode;
      var guard = 0;
      while (el.scrollWidth > host.clientWidth && guard < 26) {
        el.querySelectorAll('span').forEach(function (sp) {
          var f = parseFloat(sp.style.fontSize) || 14;
          sp.style.fontSize = Math.max(9, Math.round(f * 0.92)) + 'px';
        });
        guard++;
      }
    });
  }

  function fit() {
    if (!HOST) return;
    var stage = HOST.querySelector('#lvstage'), canvas = HOST.querySelector('#lvcanvas');
    var p = page();
    var k = stage.clientWidth / p.w;
    /* the whole page has to fit the screen height, so opening a Live view never
       needs a vertical scroll, in the page or in fullscreen */
    var dv = HOST.closest('.dview');
    if (dv) {
      var foot = HOST.querySelector('.lvfoot');
      var chrome = stage.getBoundingClientRect().top - dv.getBoundingClientRect().top;
      var avail = window.innerHeight - chrome - (foot ? foot.offsetHeight : 0) - 10;
      if (avail > 160) k = Math.min(k, avail / p.h);
    }
    canvas.style.transform = 'scale(' + k + ')';
    /* the fitted page is centred in the stage, so the leftover width splits evenly
       instead of stacking up as dead space on the right */
    canvas.style.left = Math.max(0, Math.round((stage.clientWidth - p.w * k) / 2)) + 'px';
    stage.style.height = Math.round(p.h * k) + 'px';
  }

  function box(v) {
    var d = document.createElement('div');
    d.className = 'lvvis';
    d.style.left = v.x + 'px';
    d.style.top = v.y + 'px';
    d.style.width = v.w + 'px';
    d.style.height = v.h + 'px';
    d.style.zIndex = String(v.z || 1);
    return d;
  }

  function chrome(d, v) {
    if (v.bg) d.style.background = v.bg;
    if (v.bd) d.style.border = (v.bw || 1) + 'px solid ' + v.bd;
    if (v.br) d.style.borderRadius = v.br + 'px';
    if (v.bg || v.bd) d.style.overflow = 'hidden';
  }

  function head(d, v, padL) {
    if (v.title) {
      var t = document.createElement('div');
      t.className = 'lvtitle';
      t.style.color = v.titleColor || '#fff';
      t.style.fontSize = Math.round(px(v.titleSize, 13) * 0.72) + 'px';
      t.style.whiteSpace = 'nowrap';
      t.style.fontWeight = v.titleBold ? '700' : '400';
      t.style.textAlign = v.titleAlign || 'left';
      t.style.padding = '8px ' + (padL || 12) + 'px 0';
      t.textContent = titleText(v);
      d.appendChild(t);
    }
    if (v.sub) {
      var s = document.createElement('div');
      s.className = 'lvsub';
      s.style.color = v.subColor;
      s.style.fontSize = Math.round(px(v.subSize, 11) * 0.78) + 'px';
      s.style.whiteSpace = 'nowrap';
      s.style.fontWeight = v.subBold ? '700' : '400';
      s.style.padding = '2px ' + (padL || 12) + 'px 0';
      s.textContent = v.sub;
      d.appendChild(s);
    }
  }

  function titleText(v) {
    if (!v.title) return '';
    if (v.title.text) return v.title.text;
    if (v.title.measure) return dynamicTitle(v.title.measure, v);
    return '';
  }

  /* titles that the file builds from a measure */
  function dynamicTitle(name, v) {
    try {
      if (name === 'Top Routes Title') {
        var w = where(['journey_route']);
        var r = rows('SELECT journey_route k, SUM(price) v FROM v WHERE ' + w.sql +
          ' GROUP BY 1 ORDER BY v DESC LIMIT 1', w.args)[0];
        var tot = rows('SELECT SUM(price) s FROM v WHERE ' + where().sql, where().args)[0].s;
        return 'Top 10 routes | ' + String(r.k).replace(' -> ', ' \u2192 ') + ' alone brings ' +
          (100 * r.v / tot).toFixed(1) + '%';
      }
      if (name === 'Daily Revenue Title') {
        /* his measure: "Daily revenue: £x over n days (avg £y per day)" */
        var w2 = where([]);
        var a = rows('SELECT SUM(price) s, COUNT(DISTINCT jdate) d FROM v WHERE ' + w2.sql, w2.args)[0];
        var days = (a && a.d) ? a.d : 1;
        var money = function (x) { return '\u00a3' + Math.round(x).toLocaleString('en-GB'); };
        return 'Daily revenue: ' + money(a.s) + ' over ' + days + ' days (avg ' +
          money(a.s / days) + ' per day)';
      }
      if (name === 'Title Hours') {
        var w3 = where(['dep_hour']);
        var top = rows('SELECT dep_hour k, COUNT(*) n FROM v WHERE ' + w3.sql + ' GROUP BY 1 ORDER BY n DESC LIMIT 1', w3.args)[0];
        return 'Peak hour: ' + String(top.k).padStart(2, '0') + ':00 with ' + top.n.toLocaleString('en-GB') +
          ' tickets | rush hours at 06\u201308 and 16\u201318';
      }
      if (name === 'Title Ticket Type') {
        var w4 = where(['ticket_type']);
        var tt = rows('SELECT ticket_type k, COUNT(*) n, SUM(price) s FROM v WHERE ' + w4.sql + ' GROUP BY 1 ORDER BY n DESC LIMIT 1', w4.args)[0];
        var tot2 = rows('SELECT COUNT(*) n, SUM(price) s FROM v WHERE ' + where().sql, where().args)[0];
        return 'Tickets sold and average price by ticket type';
      }
    } catch (e) { }
    return '';
  }

  function drawVisual(v, p) {
    var d = box(v);
    var t = v.t;
    // the departure-hour column chart carries a measure-built title on his page
    if (t === 'clusteredColumnChart' && !v.title && (v.roles.Category || [])[0] &&
        v.roles.Category[0].f === 'Departure Hour') {
      v.title = { measure: 'Title Hours' };
      v.sub = 'Total Rides by Departure Hour';
    }
    if (t === 'image') {
      if (v.res) {
        var img = document.createElement('img');
        img.src = v.res;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = (v.scaling === 'Fill') ? 'fill' : 'contain';
        img.style.display = 'block';
        d.appendChild(img);
      }
      return d;
    }
    if (t === 'textbox') {
      var wrap = document.createElement('div');
      wrap.className = 'lvtxt';
      (v.paras || []).forEach(function (line) {
        var el = document.createElement('div');
        if (!line.length) { el.innerHTML = '&nbsp;'; wrap.appendChild(el); return; }
        var lineMax = line.reduce(function (a, r) { return Math.max(a, Number(r.size) || 0); }, 0);
        el.style.fontSize = Math.round(lineMax * 0.773) + 'px';
        el.style.lineHeight = '1.22';
        line.forEach(function (r) {
          var sp = document.createElement('span');
          sp.textContent = r.v;
          sp.style.fontSize = Math.round((Number(r.size) || lineMax) * 0.773) + 'px';
          sp.style.color = r.color || '#fff';
          sp.style.fontWeight = r.bold ? '700' : '400';
          el.appendChild(sp);
        });
        wrap.appendChild(el);
      });
      d.appendChild(wrap);
      return d;
    }
    if (t === 'actionButton') {
      d.className = 'lvvis lvbtn';
      d.style.background = v.fill || '#12294A';
      d.style.border = (v.lw || 2) + 'px solid ' + (v.line || '#1F4E8C');
      d.style.borderRadius = '8px';
      d.style.color = v.tcolor || '#fff';
      d.style.fontSize = px(v.fs, 18) + 'px';
      d.style.fontWeight = v.bold ? '700' : '400';
      d.textContent = v.label || '';
      var target = (v.label || '').trim();
      if (target === page().name) {
        d.style.background = '#F2B134';
        d.style.borderColor = '#F2B134';
        d.style.color = '#0B172F';
      }
      if (target) {
        d.setAttribute('role', 'button');
        d.addEventListener('click', function () {
          for (var i = 0; i < LIVE.pages.length; i++) {
            if (LIVE.pages[i].name === target) { PAGE = i; S.filters = {}; render(); fit(); return; }
          }
        });
      }
      return d;
    }
    if (t === 'shape') {
      if (v.shape === 'line') {
        var ln = document.createElement('div');
        ln.style.position = 'absolute';
        ln.style.left = '0';
        ln.style.right = '0';
        ln.style.top = '50%';
        ln.style.height = (v.lw || 2) + 'px';
        ln.style.background = v.fill || v.line || '#F2B134';
        d.appendChild(ln);
      } else {
        d.style.background = v.fill || 'transparent';
        if (v.line) d.style.border = (v.lw || 1) + 'px solid ' + v.line;
      }
      return d;
    }
    if (t === 'cardVisual') {
      d.style.background = v.bg || '#1F4E8C';
      d.style.borderRadius = (v.br || 12) + 'px';
      var inner = document.createElement('div');
      inner.className = 'lvcard-in';
      inner.style.background = v.fill || '#12294A';
      inner.style.borderRadius = Math.max(0, (v.br || 12) - 2) + 'px';
      var padL = cardPad(v, p);
      var lab = document.createElement('div');
      lab.textContent = v.measure || '';
      lab.style.color = v.labelColor || '#A9C4E8';
      lab.style.fontSize = Math.round(px(v.labelSize, 14) * 0.85) + 'px';
      lab.style.fontWeight = v.labelBold ? '700' : '400';
      var val = document.createElement('div');
      var m = M[v.measure];
      var mv = measureValue(v.measure);
      val.textContent = m ? fmt(m.kind, mv) : '\u2014';
      val.style.color = (v.valueColor && v.valueColor.toUpperCase() !== '#118DFF') ? v.valueColor : '#FFFFFF';
      val.style.fontSize = Math.round(px(v.valueSize, 26) * 0.85) + 'px';
      val.style.fontWeight = v.valueBold === false ? '400' : '700';
      inner.style.paddingLeft = padL + 'px';
      inner.appendChild(lab);
      inner.appendChild(val);
      d.appendChild(inner);
      return d;
    }
    if (t === 'slicer') {
      var key = 'Fact_Rides.' + v.field;
      var vals = rows('SELECT DISTINCT ' + COL[key] + ' k FROM v WHERE ' + COL[key] + " IS NOT NULL ORDER BY 1")
        .map(function (x) { return x.k; });
      var sel = document.createElement('select');
      sel.className = 'lvsel';
      sel.style.border = '2px solid ' + (v.bd || v.line || '#1F4E8C');
      sel.style.borderRadius = (v.br || 20) + 'px';
      sel.style.color = v.itemsColor || '#EAF1FA';
      sel.style.fontSize = px(v.itemsSize, 15) + 'px';
      sel.innerHTML = '<option value="">All</option>' + vals.map(function (x) {
        return '<option value="' + attr(x) + '">' + esc(x) + '</option>';
      }).join('');
      if (filterActive(key)) sel.value = S.filters[key][0];
      sel.addEventListener('change', function () {
        if (sel.value) S.filters[key] = [sel.value]; else delete S.filters[key];
        render();
      });
      d.style.display = 'flex';
      d.style.alignItems = 'center';
      var caret = document.createElement('span');
      caret.textContent = '\u25be';
      caret.style.cssText = 'position:absolute;right:18px;top:50%;transform:translateY(-50%);pointer-events:none;font-size:14px;color:' + (v.itemsColor || '#A9C4E8');
      d.style.position = 'absolute';
      d.appendChild(sel);
      d.appendChild(caret);
      return d;
    }
    if (t === 'tableEx') { drawTable(d, v); return d; }
    // charts
    chrome(d, v);
    head(d, v, 14);
    var plot = document.createElement('div');
    plot.className = 'lvplot';
    plot.style.top = ((v.title ? Math.round(px(v.titleSize, 13) * 0.72) + 12 : 0) +
      (v.sub ? Math.round(px(v.subSize, 11) * 0.78) + 8 : 0) + 12) + 'px';
    d.appendChild(plot);
    try { drawChart(plot, v); } catch (e) {
      plot.innerHTML = '<div class="lvnote bad">could not draw: ' + esc(e.message) + '</div>';
    }
    return d;
  }

  function drawTable(d, v) {
    chrome(d, v);
    var vf = visualFilterSQL(v);
    var rowsHtml = '';
    (v.roles.Values || []).forEach(function (f) {
      var m = M[f.f];
      var val = measureValue(f.f, vf);
      rowsHtml += '<tr><td>' + esc(f.f) + '</td><td>' + (m ? fmt(m.kind, val) : '\u2014') + '</td></tr>';
    });
    var onlyVals = !(v.roles.Rows || []).length && !(v.roles.Columns || []).length && (v.roles.Values || []).length > 1;
    if (onlyVals) {
      /* a table of measures only, as Power BI draws it: one header row with the
         measure names and a single row of values */
      var vals = v.roles.Values || [];
      var sh = '';
      if (v.title) {
        sh = '<div class="lvtbl-h" style="color:' + (v.titleColor || '#fff') + ';font-size:' +
          Math.round(px(v.titleSize, 13) * 0.72) + 'px">' + esc(titleText(v)) + '</div>';
      }
      d.innerHTML = sh + '<div class="lvtblwrap" style="padding:' + (v.title ? 30 : 12) + 'px 12px 8px">' +
        '<table class="lvtbl lvtbl-wide"><thead><tr>' + vals.map(function (f) {
          return '<th>' + esc(f.f) + '</th>';
        }).join('') + '</tr></thead><tbody><tr>' + vals.map(function (f) {
          var m = M[f.f];
          var val = measureValue(f.f, vf);
          return '<td>' + (m ? fmt(m.kind, val) : '\u2014') + '</td>';
        }).join('') + '</tr></tbody></table></div>';
    } else {
      d.innerHTML = '<div class="lvtblwrap"><table class="lvtbl"><tbody>' + rowsHtml + '</tbody></table></div>';
    }
    if (v.title && !onlyVals) {
      var h = document.createElement('div');
      h.className = 'lvtbl-h';
      h.style.color = v.titleColor || '#fff';
      h.style.fontSize = (v.titleSize || 12) + 'px';
      h.textContent = titleText(v);
      d.insertBefore(h, d.firstChild);
    }
  }

  function cardPad(v, p) {
    // text starts to the right of the icon image the page places inside the card
    var best = 14;
    p.visuals.forEach(function (o) {
      if (o.t !== 'image') return;
      if (o.x >= v.x && o.x < v.x + v.w && o.y >= v.y && o.y < v.y + v.h && o.w < v.w * 0.5) {
        best = Math.max(best, Math.round(o.x + o.w - v.x + 14));
      }
    });
    return best;
  }

  function measureValue(name, extraSql) {
    var m = M[name];
    if (!m) return null;
    var w = where();
    var sql = 'SELECT ' + m.sql + ' v FROM v WHERE ' + w.sql + (m.extra ? ' AND ' + m.extra : '') +
      (extraSql ? ' AND ' + extraSql : '');
    var r = rows(sql, w.args);
    return r.length ? r[0].v : null;
  }

  /* ---------- charts ---------- */
  var PLOTBASE = {
    paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    font: { color: '#C9D6E8', family: '"Segoe UI", system-ui, sans-serif', size: 12 },
    hoverlabel: { bgcolor: '#12294A', bordercolor: '#1F4E8C', font: { color: '#EAF1FA' } },
    margin: { l: 44, r: 16, t: 8, b: 34 },
    showlegend: false, barcornerradius: 0
  };

  function seriesColor(v, name, idx, fallback) {
    var c = v.colors || {};
    var byMeta = c['m:_Measures.' + name];
    if (byMeta) return byMeta;
    return fallback;
  }

  function catColor(v, value, fallback) {
    var c = v.colors || {};
    for (var k in c) {
      if (k.indexOf('v:') === 0) {
        var raw = k.slice(2);
        var mm = raw.match(/'([^']*)'\s*\}?\s*\}?\s*$/);
        var val = mm ? mm[1] : raw.replace(/^.*Value':\s*/, '').replace(/['"}]/g, '');
        if (String(val) === String(value)) return c[k];
      }
    }
    return fallback;
  }

  /* per-visual filters read from the .pbix (filterConfig): a TopN on a column
     (top N members by row count) and categorical include/exclude lists */
  function visualFilterSQL(v) {
    var parts = [];
    if (v.topN && v.topN.field && !M[v.topN.by]) {
      var tcol = COL['Fact_Rides.' + v.topN.field] || COL[v.topN.field];
      if (tcol) parts.push(tcol + ' IN (SELECT ' + tcol + ' FROM v GROUP BY ' + tcol +
        ' ORDER BY COUNT(*) DESC LIMIT ' + (v.topN.n || 10) + ')');
    }
    (v.catFilter || []).forEach(function (f) {
      var col = COL['Fact_Rides.' + f.field] || COL[f.field];
      if (!col) return;
      var vals = f.values || [];
      if (f.exclude) {
        vals.forEach(function (val) {
          if (val === null || val === undefined) parts.push(col + ' IS NOT NULL');
          else parts.push(col + " <> '" + String(val).replace(/'/g, "''") + "'");
        });
      } else if (vals.length) {
        parts.push(col + ' IN (' + vals.map(function (x) { return "'" + String(x).replace(/'/g, "''") + "'"; }).join(',') + ')');
      }
    });
    return parts.join(' AND ');
  }

  function drawChart(plot, v) {
    var kind0 = ({ donutChart: 'pie', clusteredColumnChart: 'bar', columnChart: 'bar', clusteredBarChart: 'bar', barChart: 'bar', lineChart: 'line', lineClusteredColumnComboChart: 'combo' })[v.t] || 'bar';
    var cat = (v.roles.Category || [])[0];
    var catCol = COL[cat.t + '.' + cat.f];
    var ys = (v.roles.Y || []).filter(function (f) { return f.k === 'm'; }).map(function (f) { return f.f; });
    var y2s = (v.roles.Y2 || []).filter(function (f) { return f.k === 'm'; }).map(function (f) { return f.f; });
    var w = where([catCol]);
    if (v.t === 'lineChart' && ys.indexOf('Revenue 7D Avg') >= 0) { drawRevenueLine(plot, v, catCol, w); return; }
    var order = sortSQL(v, ys[0] || 'Total Rides', catCol);
    var extra = (ys[0] && M[ys[0]] && M[ys[0]].extra) ? ' AND ' + M[ys[0]].extra : '';
    var vf = visualFilterSQL(v);
    if (vf) extra += ' AND ' + vf;
    var sel = 'SELECT ' + catCol + ' k, ' + ys.concat(y2s).map(function (n) { return M[n].sql + ' AS "' + n + '"'; }).join(', ') +
      ' FROM v WHERE ' + w.sql + extra + ' GROUP BY 1 ' + order;
    var useTop = v.topN && (ys.indexOf(v.topN.by) >= 0 || y2s.indexOf(v.topN.by) >= 0);
    if (useTop) sel += ' LIMIT ' + v.topN.n;
    var data = rows(sel, w.args);
    if (catCol === 'day_name' || catCol === 'month_name') data = data.map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; o.k = String(r.k).slice(0, 3); return o; });
    if ((v.t === 'clusteredBarChart' || v.t === 'barChart') && (v.sort && v.sort.dir) === 'Descending') data = data.slice().reverse();

    if (kind0 !== 'line' && kind0 !== 'pie') data = data.filter(function (r) { return (Number(r[ys[0]]) || 0) !== 0; });
    var types = { donutChart: 'pie', clusteredColumnChart: 'bar', columnChart: 'bar', clusteredBarChart: 'bar', barChart: 'bar', lineChart: 'line', lineClusteredColumnComboChart: 'combo' };
    var kind = types[v.t] || 'bar';
    if (kind === 'pie') data = data.filter(function (r) { return (Number(r[ys[0]]) || 0) !== 0; });
    var labels = { displayModeBar: false, responsive: true };
    var traces = [], layout = JSON.parse(JSON.stringify(PLOTBASE));

    var horiz = (v.t === 'clusteredBarChart' || v.t === 'barChart');
    layout.xaxis = { color: v.catColor, tickfont: { size: cl(v.catSize, 12, 17), color: v.catColor }, linecolor: 'rgba(255,255,255,.18)', gridcolor: 'rgba(255,255,255,0)', zeroline: false, automargin: true };
    layout.yaxis = { color: v.valColor, tickfont: { size: cl(v.valSize, 11, 13), color: v.valColor }, gridcolor: 'rgba(255,255,255,.10)', zeroline: false, automargin: true };
    if (off(v.valShow)) {
      var va = horiz ? layout.xaxis : layout.yaxis;
      va.showticklabels = false; va.showgrid = false; va.showline = false;
    }
    if (!off(v.legendShow)) {
      layout.showlegend = true;
      layout.legend = { orientation: 'h', x: 0, y: 1.14, font: { size: cl(v.legendSize, 12, 14), color: v.legendColor }, bgcolor: 'rgba(0,0,0,0)' };
    }

    if (traces.length < 2 && kind !== 'pie') { layout.showlegend = false; }
    if (kind === 'pie') {
      var vals = data.map(function (r) { return r[ys[0]]; });
      var colors = data.map(function (r, i) { return catColor(v, r.k, i === 0 ? (v.fillDefault || '#40BBED') : ['#40BBED', '#1F6FBF', '#F2B134', '#34C77B', '#FF5A6A'][i % 5]); });
      traces.push({
        type: 'pie', hole: 0.62, domain: { x: v.w < 520 ? [0.26, 0.66] : [0.20, 0.62], y: [0.05, 0.95] }, labels: data.map(function (r) { return r.k; }), values: vals,
        marker: { colors: colors, line: { color: '#12294A', width: 4 } },
        textinfo: 'text', textposition: 'outside', sort: false,
        text: data.map(function (r) { var vv = r[ys[0]] || 0; var tt = vals.reduce(function (a, b) { return a + (b || 0); }, 0);
          return shortNum(vv) + ' (' + (100 * vv / (tt || 1)).toFixed(2) + '%)'; }),
        textfont: { size: v.w < 520 ? 11 : cl(v.labelSize, 13, 15), color: v.labelColor || '#EAF1FA' },
        hovertemplate: '%{label}<br>' + esc(ys[0]) + ' %{value:,.0f}<extra></extra>'
      });
      layout.margin = { l: 4, r: 4, t: 4, b: 4 };
      if (layout.showlegend) layout.legend = { orientation: 'v', x: 1, xanchor: 'right', y: 0.5, font: { size: cl(v.legendSize, 13, 14), color: v.legendColor },
        title: { text: (cat.f || ''), font: { size: cl(v.legendSize, 13, 14), color: v.legendColor } } };
      layout.annotations = [];
      var tot = vals.reduce(function (a, b) { return a + (b || 0); }, 0);

      var mm2 = M[ys[0]];
      if (layout.annotations) layout.annotations.push({
        text: '<b>' + (mm2 && mm2.kind === 'money' ? fmt('money', tot) : shortNum(tot)) + '</b><br><span style="font-size:10px;color:#A9C4E8">' + esc(ys[0]) + '</span>',
        showarrow: false, font: { size: 17, color: '#EAF1FA' }
      });
    } else if (kind === 'line') {
      ys.forEach(function (n, i) {
        traces.push({
          type: 'scatter', mode: 'lines', name: n,
          x: data.map(function (r) { return String(r.k).slice(0, 10); }),
          y: data.map(function (r) { return r[n]; }),
          line: { color: seriesColor(v, n, i, ['#40BBED', '#F2B134'][i % 2]), width: 2 },
          customdata: data.map(function (r) { return [String(r.k).slice(0, 10)]; }),
          hovertemplate: '%{x}<br>' + esc(n) + ' %{y:,.2f}<extra></extra>'
        });
      });
    } else {
      var horizontal = horiz;
      var stacked = !!v.stacked;
      var names = ys.concat(kind === 'combo' ? [] : []);
      names.forEach(function (n, i) {
        traces.push({
          type: 'bar', name: n,
          orientation: horizontal ? 'h' : 'v',
          x: horizontal ? data.map(function (r) { return r[n]; }) : data.map(function (r) { return String(r.k); }),
          y: horizontal ? data.map(function (r) { return String(r.k); }) : data.map(function (r) { return r[n]; }),
          marker: {
            color: data.map(function (r, j) {
              if (v.numFmt === 'ratio2') return (Number(r[n]) || 0) >= 0.999 ? '#FF5A6A' : '#34C77B';
              return catColor(v, r.k, seriesColor(v, n, i, i === 0 ? (v.fillDefault || '#40BBED') : ['#40BBED', '#F2B134', '#FF5A6A', '#34C77B'][i % 4]));
            }),
            line: { width: 0 }
          },
          customdata: data.map(function (r) { return [String(r.k)]; }),
          hovertemplate: '%{x}<br>' + esc(n) + ' %{y:,.2f}<extra></extra>'
        });
      });
      if (v.labels) {
        traces.forEach(function (t) {
          if (t.type !== 'bar') return;
          var kk = (M[t.name] && M[t.name].kind) || 'n';
          var opt = { stacked: !!v.stacked, many: data.length > 12 || kind === 'combo', ratio: v.numFmt === 'ratio2' };
          t.text = t[horizontal ? 'x' : 'y'].map(function (val) { return labelFmt(val, kk, opt); });
          t.textposition = 'outside';
          t.textfont = { size: cl(v.labelSize, 12, 15), color: v.labelColor || '#FFFFFF', family: '"Segoe UI", system-ui, sans-serif' };
          t.cliponaxis = false;
        });
      }
      if (kind === 'combo' && y2s.length) {
        y2s.forEach(function (n, i) {
          traces.push({
            type: 'scatter', mode: v.labels ? 'lines+markers+text' : 'lines+markers', name: n, yaxis: 'y2',
            text: v.labels ? data.map(function (r) { return '\u00a3' + Number(r[n]).toFixed(1); }) : undefined,
            textposition: 'top center', textfont: { size: cl(v.labelSize, 12, 14), color: v.labelColor || '#FFFFFF' },
            x: data.map(function (r) { return String(r.k); }),
            y: data.map(function (r) { return r[n]; }),
            line: { color: seriesColor(v, n, i, '#40BBED'), width: 2 },
            marker: { size: 7, color: seriesColor(v, n, i, '#40BBED') },
            hovertemplate: '%{x}<br>' + esc(n) + ' %{y:,.2f}<extra></extra>'
          });
        });
        layout.yaxis2 = { overlaying: 'y', side: 'right', showgrid: false, color: v.valColor, tickfont: { size: v.valSize || 11, color: v.valColor }, automargin: true };
        layout.margin.r = 46;
      }
      if (v.labels && kind !== 'combo') {
        var vax = horizontal ? layout.xaxis : layout.yaxis;
        vax.showticklabels = false; vax.showgrid = false; vax.showline = false;
      }
      if (horizontal) {
        var maxLen = data.reduce(function (a, r) { return Math.max(a, String(r.k).length); }, 0);
        layout.margin.l = Math.min(Math.round(v.w * 0.40), 24 + Math.round(maxLen * px(v.catSize, 12) * 0.52));
        layout.margin.r = Math.max(layout.margin.r, 96);
        var mx = data.reduce(function (a, r) { var q = Math.max.apply(null, ys.map(function (n) { return Number(r[n]) || 0; })); return Math.max(a, q); }, 0);
        if (mx > 0) layout.xaxis.range = [0, mx * 1.16];
        if (off(v.valShow)) { layout.xaxis.showticklabels = false; layout.xaxis.showline = false; layout.xaxis.showgrid = false; }
        layout.yaxis.type = 'category';
        layout.yaxis.automargin = false;
        layout.xaxis.automargin = false;
        layout.xaxis.gridcolor = 'rgba(255,255,255,.10)';
        layout.yaxis.gridcolor = 'rgba(255,255,255,0)';
      } else {
        layout.xaxis.type = 'category';
      }
      layout.barmode = stacked ? 'stack' : 'group';
      layout.bargap = kind === 'combo' ? 0.55 : (v.inner ? 0.25 : 0.3);
    }

    Plotly.react(plot, traces, layout, labels).then(function (gd) {
      gd.removeAllListeners('plotly_click');
      gd.on('plotly_click', function (ev) {
        var pt = ev.points && ev.points[0];
        if (!pt) return;
        var val = pt.customdata;
        while (val && typeof val === 'object' && val.length) val = val[0];
        if (val === undefined || val === null) val = pt.label;
        if (val === undefined || val === null) return;
        toggle('Fact_Rides.' + cat.f, String(val));
      });
    });
  }

  function drawRevenueLine(plot, v, catCol, w) {
    var data = rows('SELECT jdate d, SUM(price) v FROM v WHERE ' + w.sql + ' GROUP BY 1 ORDER BY 1', w.args);
    var dates = data.map(function (x) { return String(x.d).slice(0, 10); });
    var rev = data.map(function (x) { return x.v; });
    var a7 = rev.map(function (_, i) {
      var from = Math.max(0, i - 6), s = 0;
      for (var k = from; k <= i; k++) s += rev[k];
      return s / (i - from + 1);
    });
    var traces = [
      { type: 'scatter', mode: 'lines', name: 'Total Revenue', x: dates, y: rev,
        line: { color: seriesColor(v, 'Total Revenue', 0, '#40BBED'), width: 2 },
        customdata: dates.map(function (d) { return [d]; }),
        hovertemplate: '%{x}<br>Total Revenue \u00a3%{y:,.0f}<extra></extra>' },
      { type: 'scatter', mode: 'lines', name: 'Revenue 7D Avg', x: dates, y: a7,
        line: { color: '#F2B134', width: 2, dash: 'dot' }, hovertemplate: '%{x}<br>7D Avg \u00a3%{y:,.0f}<extra></extra>' }
    ];
    var layout = JSON.parse(JSON.stringify(PLOTBASE));
    layout.margin = { l: 44, r: 16, t: 10, b: 34 };
    layout.xaxis = { type: 'date', color: v.catColor, tickfont: { size: px(v.catSize, 11), color: v.catColor }, gridcolor: 'rgba(255,255,255,0)',
      zeroline: false, automargin: true, tickformat: '%b %Y', dtick: 'M1', hoverformat: '%d %b %Y' };
    layout.yaxis = { color: v.valColor, tickfont: { size: px(v.valSize, 11), color: v.valColor }, gridcolor: 'rgba(255,255,255,.10)', zeroline: false, automargin: true, tickprefix: '\u00a3', tickformat: ',.0f' };
    if (off(v.valShow)) { layout.yaxis.showticklabels = false; layout.yaxis.showgrid = false; }
    layout.showlegend = true;
    layout.legend = { orientation: 'h', x: 0, y: 1.16, font: { size: px(v.legendSize, 12), color: v.legendColor }, bgcolor: 'rgba(0,0,0,0)' };
    Plotly.react(plot, traces, layout, { displayModeBar: false, responsive: true }).then(function (gd) {
      gd.removeAllListeners('plotly_click');
      gd.on('plotly_click', function (ev) {
        var pt = ev.points && ev.points[0];
        if (!pt) return;
        var val = pt.customdata;
        while (val && typeof val === 'object' && val.length) val = val[0];
        if (val) toggle('Dim_Date.Date', String(val));
      });
    });
  }

  function shortNum(n) {
    n = Number(n) || 0;
    if (Math.abs(n) >= 1000) return (n / 1000).toFixed(Math.abs(n) >= 10000 ? 0 : 1) + 'K';
    return String(Math.round(n * 10) / 10);
  }
  function labelFmt(val, kind, opt) {
    var n = Number(val);
    if (!isFinite(n)) return '';
    opt = opt || {};
    if (opt.ratio) return n.toFixed(2);
    if (kind === 'pct0' || kind === 'pct1' || kind === 'pct2') {
      return (n * 100).toFixed(opt.stacked ? 0 : 2) + '%';
    }
    if (kind === 'money' || kind === 'money1' || kind === 'money3') return '\u00a3' + shortNum(n);
    return opt.many ? shortNum(n) : String(Math.round(n));
  }

  function sortSQL(v, measure, catCol) {
    var by = (v.sort && v.sort.by) || measure;
    var dir = (v.sort && v.sort.dir) === 'Ascending' ? 'ASC' : 'DESC';
    if (catCol === 'jdate') return 'ORDER BY 1 ASC';
    if (catCol === 'day_name') return 'ORDER BY ((day_of_week + 6) % 7) ASC';
    if (by === 'month_no') return 'ORDER BY month_no ' + dir;
    if (by === 'day_of_week') return 'ORDER BY day_of_week ' + dir;
    if (M[by]) return 'ORDER BY ' + M[by].sql + ' ' + dir + ', 1 ASC';
    return 'ORDER BY 1 ' + dir;
  }

  /* ---------- build ---------- */
  function build(panel) {
    if (panel.dataset.built) return;
    panel.dataset.built = '1';
    HOST = panel;
    panel.innerHTML = '<div class="lvnote">reading the report layout and the warehouse\u2026</div>';
    boot().then(function () {
      panel.innerHTML =
        '<div class="lvhost">' +
        '<div class="lvtop"><span class="lvtop-note" id="lvtopnote" aria-live="polite">original view</span>' +
        '<button class="lvreset" id="lvreset" type="button">Reset</button></div>' +
        '<div class="lvstage" id="lvstage"><div class="lvcanvas" id="lvcanvas"></div></div>' +
        '<div class="lvfoot"><div class="lvchips" id="lvchips"></div>' +
        '<div class="lvhonest">Live rebuild by this site from its own warehouse, laid out from the .pbix. ' +
        'Not Power BI running here.</div></div>' +
        '</div>';
      panel.querySelector('#lvreset').addEventListener('click', resetAll);
      render();
      window.addEventListener('resize', fit);
      document.addEventListener('fullscreenchange', fit);
      /* the page is measured before the panel has its final place on screen, so
         measure again once it has settled */
      setTimeout(fit, 400);
      setTimeout(fit, 1400);
    }).catch(function (e) {
      panel.innerHTML = '<div class="lvnote bad">could not open the report: ' + esc(e.message) + '</div>';
    });
  }

  window.PBILive = { build: build, q: function (sql, args) { return rows(sql, args); }, filters: function () { return S.filters; } };
})();

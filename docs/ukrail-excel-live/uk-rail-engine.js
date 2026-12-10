/* UK National Rail dashboard - data engine.
   Decodes the packed dataset taken from the workbook's 02_Data_Transactions sheet
   and reproduces the dashboard's own aggregation formulas (SUMIFS / COUNTIFS /
   AVERAGEIFS over the four slicer columns, cells C86:C89 on 01_Dashboard). */
(function (root) {
  'use strict';

  var SENTINEL = 65535; // delay cell is blank (all 1,880 cancelled journeys)

  function b64ToBytes(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64')); // node (tests)
  }

  function decode(data) {
    var bytes = b64ToBytes(data.packed);
    var n = data.meta.rowCount, stride = data.meta.recordBytes;
    var t = {
      n: n,
      cls: new Uint8Array(n), typ: new Uint8Array(n), pur: new Uint8Array(n), pay: new Uint8Array(n),
      sta: new Uint8Array(n), rsn: new Uint8Array(n), ref: new Uint8Array(n),
      days: new Uint8Array(n), hour: new Uint8Array(n), dday: new Uint8Array(n),
      phour: new Uint8Array(n), pmin: new Uint8Array(n), rail: new Uint8Array(n),
      stn: new Uint16Array(n), pdate: new Uint16Array(n),
      price: new Uint16Array(n), delay: new Uint16Array(n)
    };
    for (var i = 0, o = 0; i < n; i++, o += stride) {
      t.cls[i] = bytes[o]; t.typ[i] = bytes[o + 1]; t.pur[i] = bytes[o + 2]; t.pay[i] = bytes[o + 3];
      t.sta[i] = bytes[o + 4]; t.rsn[i] = bytes[o + 5]; t.ref[i] = bytes[o + 6];
      t.days[i] = bytes[o + 7]; t.hour[i] = bytes[o + 8];
      t.phour[i] = bytes[o + 9]; t.pmin[i] = bytes[o + 10];
      t.dday[i] = bytes[o + 11]; t.rail[i] = bytes[o + 12];
      t.stn[i] = bytes[o + 13] | (bytes[o + 14] << 8);
      t.pdate[i] = bytes[o + 15] | (bytes[o + 16] << 8);
      t.price[i] = bytes[o + 17] | (bytes[o + 18] << 8);
      t.delay[i] = bytes[o + 19] | (bytes[o + 20] << 8);
    }
    return t;
  }

  /* Filter values are dictionary labels, or 'All' for no filter on that column. */
  function compute(t, dict, filter) {
    var want = {
      cls: idxOf(dict.class, filter.class),
      typ: idxOf(dict.ticketType, filter.ticketType),
      pur: idxOf(dict.purchaseType, filter.purchaseType),
      pay: idxOf(dict.paymentMethod, filter.paymentMethod)
    };
    var nC = dict.class.length, nT = dict.ticketType.length, nR = dict.delayReason.length;
    var r = {
      rows: 0, revenue: 0, onTime: 0, cancelled: 0, delayed: 0,
      delaySum: 0, delayCount: 0, refunds: 0,
      classRev: new Float64Array(nC), classTickets: new Float64Array(nC),
      comboRev: new Float64Array(nC * nT),
      advPrice: new Float64Array(7), advCount: new Float64Array(7),
      status: new Float64Array(3),
      reasonSum: new Float64Array(nR), reasonCount: new Float64Array(nR),
      hours: new Float64Array(24), april: new Float64Array(30)
    };
    for (var i = 0; i < t.n; i++) {
      if (want.cls >= 0 && t.cls[i] !== want.cls) continue;
      if (want.typ >= 0 && t.typ[i] !== want.typ) continue;
      if (want.pur >= 0 && t.pur[i] !== want.pur) continue;
      if (want.pay >= 0 && t.pay[i] !== want.pay) continue;
      var price = t.price[i];
      r.rows++; r.revenue += price;
      r.classRev[t.cls[i]] += price; r.classTickets[t.cls[i]]++;
      r.comboRev[t.cls[i] * nT + t.typ[i]] += price;
      var st = t.sta[i];
      r.status[st]++;
      if (st === 0) r.onTime++;
      else if (st === 1) r.delayed++;
      else r.cancelled++;
      if (t.ref[i] === 1) r.refunds++;
      if (t.delay[i] !== SENTINEL) { r.delaySum += t.delay[i]; r.delayCount++; }
      if (t.days[i] < 7) { r.advPrice[t.days[i]] += price; r.advCount[t.days[i]]++; }
      if (t.delay[i] !== SENTINEL) {                   // AVERAGEIFS ignores the blank delay cells
        r.reasonCount[t.rsn[i]]++;
        r.reasonSum[t.rsn[i]] += t.delay[i];
      }
      r.hours[t.hour[i]]++;
      var d = t.dday[i] - 91;                         // 2024-04-01 is day 91 of 2024
      if (d >= 0 && d < 30) r.april[d] += price;
    }
    return r;
  }

  function idxOf(list, label) {
    if (!label || label === 'All') return -1;
    var i = list.indexOf(label);
    return i < 0 ? -1 : i;
  }

  /* ---- number formats used by the workbook (xl/styles.xml + chart numFmt) ---- */
  function fmt(value, code) {
    if (code === undefined || code === null || code === 'General') return general(value);
    var sections = splitSections(code);
    var sec = value > 0 ? sections[0] : (value < 0 ? sections[1] : sections[2]);
    if (sec === undefined) sec = sections[0];
    if (sec === '') return '';
    return runFormat(Math.abs(value), sec);
  }

  function splitSections(code) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < code.length; i++) {
      var ch = code[i];
      if (ch === '"') { q = !q; cur += ch; continue; }
      if (ch === ';' && !q) { out.push(cur); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur);
    return out;
  }

  function runFormat(v, sec) {
    var out = '', i = 0, numStart = -1, numEnd = -1;
    var plain = '';
    // find the numeric placeholder run
    for (i = 0; i < sec.length; i++) {
      var ch = sec[i];
      if (ch === '"') { i++; while (i < sec.length && sec[i] !== '"') i++; continue; }
      if ('#0,.%'.indexOf(ch) >= 0) { if (numStart < 0) numStart = i; numEnd = i; }
    }
    if (numStart < 0) return stripLiterals(sec);
    var prefix = stripLiterals(sec.slice(0, numStart));
    var suffix = stripLiterals(sec.slice(numEnd + 1));
    var pattern = sec.slice(numStart, numEnd + 1);
    var percent = pattern.indexOf('%') >= 0;
    var dec = 0, dot = pattern.indexOf('.');
    if (dot >= 0) for (var k = dot + 1; k < pattern.length; k++) if (pattern[k] === '0' || pattern[k] === '#') dec++;
    var val = percent ? v * 100 : v;
    var grouped = pattern.indexOf(',') >= 0;
    plain = val.toFixed(dec);
    if (percent) suffix = '%' + suffix;
    if (grouped) {
      var parts = plain.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      plain = parts.join('.');
    }
    return prefix + plain + suffix;
  }

  function stripLiterals(s) {
    var out = '', i = 0;
    for (i = 0; i < s.length; i++) {
      if (s[i] === '"') { i++; while (i < s.length && s[i] !== '"') { out += s[i]; i++; } continue; }
      if (s[i] === '\\') { i++; out += s[i]; continue; }
      out += s[i];
    }
    return out;
  }

  function general(v) {
    if (!isFinite(v)) return '';
    var a = Math.abs(v);
    if (a >= 1000) return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (Number.isInteger(v)) return String(v);
    return String(Math.round(v * 100) / 100);
  }

  var Engine = { decode: decode, compute: compute, format: fmt, general: general, SENTINEL: SENTINEL };
  if (typeof module === 'object' && module.exports) module.exports = Engine;
  else root.UKRailEngine = Engine;
})(typeof self !== 'undefined' ? self : this);

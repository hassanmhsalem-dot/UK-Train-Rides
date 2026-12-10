/* Story - "UK Train Rides" storyboard.
   The workbook stores the story as a storyboard with four story points, each one
   a captured sheet of one of the four dashboards. This module is a small player:
   a caption strip plus the matching dashboard, reusing the four dashboard modules
   (no duplicated chart code, no extra data). */
(function () {
  'use strict';
  if (!window.UKRAIL) throw new Error('load engine/ukrail-engine.js first');

  /* captions exactly as stored in the workbook; points 2-4 have no caption there */
  var POINTS = [
    { dashboard: 'revenue-overview', caption: '1. \u00a3703K Net Revenue Achieved, Despite \u00a338.7K Lost to Refunds' },
    { dashboard: 'operations', caption: '' },
    { dashboard: 'routes-stations', caption: '' },
    { dashboard: 'passenger-ticketing', caption: '' }
  ];

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  window.UKRAIL.mountStory = function (root, opts) {
    opts = opts || {};
    var idx = Math.min(Math.max(opts.start || 0, 0), POINTS.length - 1);

    root.classList.add('ukr-story');
    var bar = el('div', 'ukr-story-bar');
    var prev = el('button', 'ukr-story-nav', '\u2039');
    var next = el('button', 'ukr-story-nav', '\u203a');
    var mid = el('div', 'ukr-story-mid');
    var count = el('div', 'ukr-story-count');
    var caption = el('div', 'ukr-story-caption');
    var dots = el('div', 'ukr-story-dots');
    var stage = el('div', 'ukr-story-stage');

    prev.type = 'button'; next.type = 'button';
    prev.setAttribute('aria-label', 'Previous story point');
    next.setAttribute('aria-label', 'Next story point');
    mid.appendChild(count); mid.appendChild(caption); mid.appendChild(dots);
    bar.appendChild(prev); bar.appendChild(mid); bar.appendChild(next);
    root.appendChild(bar); root.appendChild(stage);

    function nameOf(id) {
      var s = window.UKRAIL.spec(id);
      return s ? s.name : id;
    }

    function draw() {
      var p = POINTS[idx];
      count.textContent = 'Point ' + (idx + 1) + ' of ' + POINTS.length;
      caption.textContent = p.caption || '';
      caption.classList.toggle('ukr-story-sub', !p.caption);
      dots.innerHTML = '';
      POINTS.forEach(function (_, i) {
        var d = el('button', 'ukr-story-dot' + (i === idx ? ' on' : ''));
        d.type = 'button';
        d.setAttribute('aria-label', 'Story point ' + (i + 1));
        d.addEventListener('click', function () { idx = i; draw(); });
        dots.appendChild(d);
      });
      prev.disabled = idx === 0;
      next.disabled = idx === POINTS.length - 1;
      stage.innerHTML = '';
      var host = el('div', 'ukr-story-host');
      host.setAttribute('data-ukrail-dashboard', p.dashboard);
      stage.appendChild(host);
      window.UKRAIL.mountAll();
    }

    prev.addEventListener('click', function () { if (idx > 0) { idx--; draw(); } });
    next.addEventListener('click', function () { if (idx < POINTS.length - 1) { idx++; draw(); } });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' && idx > 0) { idx--; draw(); }
      if (ev.key === 'ArrowRight' && idx < POINTS.length - 1) { idx++; draw(); }
    });

    draw();
  };
})();

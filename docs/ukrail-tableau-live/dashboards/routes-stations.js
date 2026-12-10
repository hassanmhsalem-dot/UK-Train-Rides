/* Dashboard 3 of 4 - Routes & Stations Analysis
   Zones, sizes and colours read from the workbook
   (<dashboard name='Routes &amp; Stations Analysis'>). */
(function () {
  'use strict';
  if (!window.UKRAIL) throw new Error('load engine/ukrail-engine.js first');

  window.UKRAIL.register('routes-stations', {
    id: 'routes-stations',
    name: 'Routes & Stations Analysis',
    size: { w: 1257, h: 534 },
    background: '#19222d',

    colors: { ttype: { Advance: '#1170aa', 'Off-Peak': '#a3acb9', Anytime: '#fc7d0b' } },

    title: { text: 'Routes & Stations Analysis', x: 0, y: 0, w: 34500, h: 8800, bg: '#003e5a', fontSize: 18 },

    filters: [
      { field: 'arr', label: 'Arrival Destination', x: 35500, y: 0, w: 13511, h: 8800 },
      { field: 'cls', label: 'Ticket Class', x: 49411, y: 0, w: 12247, h: 8800 },
      { field: 'dep', label: 'Departure Station', x: 62058, y: 0, w: 13511, h: 8800 },
      { field: 'hour', label: 'Departure Hour', x: 75970, y: 0, w: 23629, h: 8800, mode: 'range', min: 0, max: 23 }
    ],

    sheets: [
      { id: 'kpi-station', type: 'kpi', x: 0, y: 9200, w: 35132, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Busiest station', format: 'text',
        measure: { agg: 'top', field: 'dep', of: { agg: 'sum', field: 'price' } } },
      { id: 'kpi-route', type: 'kpi', x: 35632, y: 9200, w: 31683, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Top Revenue Route', format: 'text',
        measure: { agg: 'top', field: 'route', of: { agg: 'sum', field: 'price' } } },
      /* The workbook filters this sheet to the top route by revenue and then
         counts its rows, so the card reads 3,922 - the ticket count of
         London Kings Cross -> York, not the 64 distinct routes. Reproduced
         as-is; see README "Known workbook quirks". */
      { id: 'kpi-routes', type: 'kpi', x: 67816, y: 9200, w: 14442, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Total Active Routes', format: 'int',
        measure: { agg: 'topThen', field: 'route', of: { agg: 'sum', field: 'price' }, then: { agg: 'count' } } },
      { id: 'kpi-duration', type: 'kpi', x: 82758, y: 9200, w: 16741, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Avg. Journey Duration', format: 'dec1', suffix: 'Minutes',
        measure: { agg: 'topThen', field: 'route', of: { agg: 'sum', field: 'price' }, then: { agg: 'avg', field: 'dur' } } },

      { id: 'stations', type: 'barH', x: 0, y: 21960, w: 47768, h: 43548,
        title: 'Top 10 Departure Stations', fitHeight: 0.66, barFill: 0.86, dim: 'dep', color: 'ttype', format: 'money',
        axisTitle: 'Total Revenue', labelWidth: 104, barHeight: 16,
        stackOrder: ['Off-Peak', 'Anytime', 'Advance'],
        measure: { agg: 'sum', field: 'price' } },

      { id: 'station-legend', type: 'legend', x: 37344, y: 40695, w: 11471, h: 11663,
        color: 'ttype', title: 'Ticket Type', box: true, members: ['Advance', 'Anytime', 'Off-Peak'] },

      { id: 'routes', type: 'barH', x: 50500, y: 22000, w: 49500, h: 44000,
        title: 'Revenue & Volume by Route', fitHeight: 0.86, dim: 'route', format: 'money', limit: 10,
        axisTitle: 'Total Revenue', labelWidth: 200, barHeight: 15, colorBy: 'count', padR: 132,
        measure: { agg: 'sum', field: 'price' },
        labelFn: function (d, v) {
          return window.UKRAIL.fmt('money', v) + ' (' + window.UKRAIL.fmt('int', d.rows.length) + ' tickets)';
        } },

      { id: 'hours', type: 'dual', x: 0, y: 66500, w: 100000, h: 33500,
        title: 'Peak Departure Hours: Volume vs Revenue', fitHeight: 0.98, dim: 'hour',
        leftTitle: 'Tickets Volume', rightTitle: 'Total Revenue (£)', xTitle: 'Departure Hour',
        barWidth: 30, barTicks: [0, 1000, 2000, 3000], lineTicks: [0, 50000, 100000],
        barMeasure: { agg: 'count' }, lineMeasure: { agg: 'sum', field: 'price' } }
    ]
  });
})();

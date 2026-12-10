/* Dashboard 2 of 4 - Passenger & Ticketing Analysis
   Zones, sizes and colours read from the workbook
   (<dashboard name='Passenger &amp; Ticketing Analysis'>). */
(function () {
  'use strict';
  if (!window.UKRAIL) throw new Error('load engine/ukrail-engine.js first');

  window.UKRAIL.register('passenger-ticketing', {
    id: 'passenger-ticketing',
    name: 'Passenger & Ticketing Analysis',
    size: { w: 1257, h: 534 },
    background: '#19222d',

    aliases: { railcard: { None: 'No Railcard' } },

    colors: {
      ttype: { Advance: '#1170aa', 'Off-Peak': '#a3acb9', Anytime: '#fc7d0b' },
      cls: { 'First Class': '#1170aa', Standard: '#fc7d0b' }
    },

    title: { text: 'Passenger & Ticketing Analysis', x: 0, y: 0, w: 39500, h: 8800, bg: '#003e5a', fontSize: 18 },

    filters: [
      { field: 'dep', label: 'Departure Station', x: 40500, y: 0, w: 12349, h: 8800 },
      { field: 'cls', label: 'Ticket Class', x: 53250, y: 0, w: 10224, h: 8800 },
      { field: 'purchase', label: 'Purchase Type', x: 63875, y: 0, w: 11287, h: 8800 },
      { field: 'railcard', label: 'Railcard', x: 75562, y: 0, w: 10224, h: 8800 },
      { field: 'pay', label: 'Payment Method', x: 86187, y: 0, w: 13412, h: 8800 }
    ],

    sheets: [
      { id: 'kpi-ttype', type: 'kpi', x: 0, y: 9200, w: 32833, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Most requested ticket types', format: 'text',
        measure: { agg: 'top', field: 'ttype', of: { agg: 'count' } } },
      { id: 'kpi-pay', type: 'kpi', x: 33333, y: 9200, w: 32833, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Top payment method', format: 'text',
        measure: { agg: 'top', field: 'pay', of: { agg: 'count' } } },
      { id: 'kpi-adv', type: 'kpi', x: 66666, y: 9200, w: 32833, h: 12000, bg: '#003e5a', valueSize: 12,
        label: 'Avg Advance Days', format: 'dec2', measure: { agg: 'avg', field: 'adv' } },

      { id: 'ttype-rev', type: 'barV', x: 0, y: 22000, w: 44500, h: 37000,
        title: 'Revenue Split by Ticket Type', fitHeight: 0.86, barWidth: 96, barSlot: 0.9, dim: 'ttype', format: 'money',
        axisTitle: 'Total Revenue', color: '#4e79a6', ticks: [0, 100000, 200000, 300000],
        measure: { agg: 'sum', field: 'price' } },

      { id: 'class-split', type: 'stack100', x: 45500, y: 22000, w: 54500, h: 37000,
        title: 'Ticket Class: Volume vs Revenue', fitHeight: 0.74, dimTitle: 'Ticket Class', color: 'cls',
        members: ['Standard', 'First Class'],
        rowsSpec: [
          { label: 'Revenue', measure: { agg: 'sum', field: 'price' } },
          { label: 'Tickets Volume', measure: { agg: 'count' } }
        ] },

      { id: 'railcard', type: 'barH', x: 0, y: 59000, w: 44500, h: 39500,
        title: 'Railcard Impact', fitHeight: 0.78, dim: 'railcard', format: 'money',
        axisTitle: 'Total Revenue (£)', labelWidth: 78, barHeight: 18, padR: 146, color: '#4e79a6',
        ticks: [0, 100000, 200000, 300000, 400000, 500000, 600000, 700000],
        measure: { agg: 'sum', field: 'price' },
        labelFn: function (d, v) {
          var avg = window.UKRAIL.measure(d.rows, { agg: 'avg', field: 'price' });
          return window.UKRAIL.fmt('money', v) + ' (Avg: ' + window.UKRAIL.fmt('money2', avg) + ')';
        } },

      { id: 'payments', type: 'barH', x: 45500, y: 59000, w: 54500, h: 39500,
        title: 'Passenger Payment Method Preferences', fitHeight: 0.78, dim: 'pay', format: 'int',
        axisTitle: 'Distinct count of Transaction ID', labelWidth: 92, barHeight: 20, color: '#4e79a6',
        ticks: [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000, 16000, 17000, 18000, 19000, 20000, 21000],
        measure: { agg: 'count' } }
    ]
  });
})();

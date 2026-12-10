/* Dashboard 4 of 4 - Operations Analysis
   Zones, sizes and colours read from the workbook
   (<dashboard name='Operations Analysis'>) and from the author's Tableau
   screenshot of the same dashboard (rate cards show whole percents there).
   The delay-cost sheet keeps his five reasons. */
(function () {
  'use strict';
  if (!window.UKRAIL) throw new Error('load engine/ukrail-engine.js first');

  window.UKRAIL.register('operations', {
    id: 'operations',
    name: 'Operations Analysis',
    size: { w: 1257, h: 534 },
    background: '#19222d',

    colors: {
      status: { Cancelled: '#1170aa', 'On Time': '#a3acb9', Delayed: '#fc7d0b' },
      refund: { No: '#1170aa', Yes: '#fc7d0b' }
    },

    title: { text: 'Operations Analysis', x: 0, y: 0, w: 25500, h: 8800, bg: '#00557f', fontSize: 18 },

    filters: [
      { field: 'dep', label: 'Departure Station', x: 26500, y: 0, w: 13600, h: 8800 },
      { field: 'reason', label: 'Reason for Delay', x: 40500, y: 0, w: 12433, h: 8800 },
      { field: 'status', label: 'Journey Status', x: 53333, y: 0, w: 12433, h: 8800 },
      { field: 'ttype', label: 'Ticket Type', x: 66166, y: 0, w: 12433, h: 8800 },
      { field: 'hour', label: 'Departure Hour', x: 79000, y: 0, w: 20600, h: 8800, mode: 'range', min: 0, max: 23 }
    ],

    sheets: [
      { id: 'kpi-delay', type: 'kpi', x: 0, y: 9200, w: 19500, h: 12000, bg: '#003e5a', valueSize: 14,
        label: 'Average Delay Duration', format: 'dec1',
        measure: { agg: 'avg', field: 'delay' } },
      /* workbook logic: COUNTD([Transaction ID]) with no status filter */
      { id: 'kpi-dc', type: 'kpi', x: 20000, y: 9200, w: 19500, h: 12000, bg: '#003e5a', valueSize: 14,
        label: 'Delayed & Cancelled', format: 'int', measure: { agg: 'count' } },
      { id: 'kpi-ontime', type: 'kpi', x: 40000, y: 9200, w: 19500, h: 12000, bg: '#003e5a', valueSize: 14,
        label: 'On Time Rate', format: 'pct0',
        measure: { agg: 'rate', field: 'status', value: 'On Time' } },
      { id: 'kpi-cancelled', type: 'kpi', x: 60000, y: 9200, w: 19500, h: 12000, bg: '#003e5a', valueSize: 14,
        label: 'Cancelled Rate', format: 'pct0',
        measure: { agg: 'rate', field: 'status', value: 'Cancelled' } },
      { id: 'kpi-delayed', type: 'kpi', x: 80000, y: 9200, w: 19500, h: 12000, bg: '#003e5a', valueSize: 14,
        label: 'Delayed Rate', format: 'pct0',
        measure: { agg: 'rate', field: 'status', value: 'Delayed' } },

      { id: 'status-time', type: 'stack100v', x: 0, y: 22000, w: 28500, h: 78000,
        title: 'Journey Status Breakdown Over Time', dim: 'month', color: 'status',
        order: ['January', 'February', 'March', 'April'],
        stackOrder: ['On Time', 'Delayed', 'Cancelled'], barWidth: 30,
        measure: { agg: 'count' } },

      { id: 'refunds-status', type: 'stackedV', x: 29200, y: 22000, w: 70800, h: 35000,
        title: 'Refund Requests by Journey Status', dim: 'status', color: 'refund',
        stackOrder: ['No', 'Yes'], barWidth: 120,
        measure: { agg: 'count' } },

      { id: 'delay-cost', type: 'barH', x: 29200, y: 57500, w: 34500, h: 41500,
        title: 'Financial Impact of Delays', dim: 'reason', format: 'money',
        axisTitle: 'Refund Loss (£)', labelWidth: 92, barHeight: 20,
        where: { field: 'reason', in: ['Technical Issue', 'Staffing', 'Traffic', 'Signal Failure', 'Weather'] },
        measure: { agg: 'sumif', field: 'price', where: 'refund', value: 'Yes' } },

      { id: 'delay-reasons', type: 'barH', x: 64200, y: 57500, w: 35800, h: 41500,
        title: 'Top Reasons for Journey Delays', dim: 'reason', format: 'int',
        labelWidth: 92, barHeight: 18, color: '#1170aa', axis: false,
        measure: { agg: 'count' } }
    ]
  });
})();

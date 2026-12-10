/* Dashboard 1 of 4 - Revenue Overview
   Zones, sizes and colours read from 3-UK_Train_Rides_Tableau_Dashboard.twb
   (<dashboard name='Revenue Overview'>), data from the .hyper extract. */
(function () {
  'use strict';
  if (!window.UKRAIL) throw new Error('load engine/ukrail-engine.js first');

  window.UKRAIL.register('revenue-overview', {
    id: 'revenue-overview',
    name: 'Revenue Overview',
    size: { w: 1257, h: 534 },
    background: '#19222d',

    colors: {
      purchase: { Online: '#1170aa', Station: '#fc7d0b' },
      cls: { 'First Class': '#1170aa', Standard: '#fc7d0b' }
    },
    scale: ['#b9def1', '#8ab9d9', '#6798c1', '#4777a5', '#2b5784'],

    title: { text: 'Revenue Overview', x: 0, y: 0, w: 21500, h: 8800, bg: 'rgba(0,85,127,0.61)', fontSize: 18 },

    filters: [
      { field: 'purchase', label: 'Purchase Type', x: 22500, y: 0, w: 9933, h: 8800 },
      { field: 'status', label: 'Journey Status', x: 32833, y: 0, w: 9933, h: 8800 },
      { field: 'cls', label: 'Ticket Class', x: 43166, y: 0, w: 9933, h: 8800 },
      { field: 'dep', label: 'Departure Station', x: 53500, y: 0, w: 12000, h: 8800 },
      { field: 'month', label: 'Month of Date of Journey', x: 65900, y: 0, w: 15100, h: 8800 },
      { field: 'hour', label: 'Departure Hour', x: 81400, y: 0, w: 18200, h: 8800, mode: 'range', min: 0, max: 23 }
    ],

    sheets: [
      /* KPI row - Tableau "text" sheets with customised labels */
      { id: 'kpi-tickets', type: 'kpi', x: 0, y: 9200, w: 23187, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Number of Sales Ticket', format: 'int', measure: { agg: 'count' } },
      { id: 'kpi-gross', type: 'kpi', x: 23687, y: 9200, w: 14864, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Gross Revenue', format: 'money', measure: { agg: 'sum', field: 'price' } },
      { id: 'kpi-refund', type: 'kpi', x: 39052, y: 9200, w: 13200, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Refund Loss', format: 'money',
        measure: { agg: 'sumif', field: 'price', where: 'refund', value: 'Yes' } },
      { id: 'kpi-net', type: 'kpi', x: 52752, y: 9200, w: 13200, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Net Revenue', format: 'money',
        measure: { agg: 'net', field: 'price', where: 'refund', value: 'Yes' } },
      { id: 'kpi-rate', type: 'kpi', x: 66453, y: 9200, w: 17681, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Refund Loss Rate', format: 'pct2',
        measure: { agg: 'refundrate', field: 'price', where: 'refund', value: 'Yes' } },
      { id: 'kpi-avg', type: 'kpi', x: 84635, y: 9200, w: 14864, h: 12000, bg: '#003e5a', valueSize: 15,
        label: 'Average Price', format: 'money2', measure: { agg: 'avg', field: 'price' } },

      /* charts */
      { id: 'pie-channel', type: 'pie', x: 0, y: 22000, w: 27000, h: 37000, cx: 0.37,
        title: 'Revenue by Purchase Channel (Online vs. Station)', fitHeight: 0.95,
        dim: 'purchase', color: 'purchase', format: 'money', order: ['Online', 'Station'],
        measure: { agg: 'sum', field: 'price' } },

      { id: 'grouped-class', type: 'grouped', x: 27500, y: 22000, w: 36500, h: 37000,
        title: 'Net Revenue vs. Refund Loss by Class', fitHeight: 0.90,
        dim: 'cls', dimTitle: 'Ticket Class', axisTitle: 'Amount (£)',
        categories: ['First Class', 'Standard'],
        measures: [
          { label: 'Net Revenue', color: '#1170aa', agg: 'net', field: 'price', where: 'refund', value: 'Yes' },
          { label: 'Refund Loss', color: '#fc7d0b', agg: 'sumif', field: 'price', where: 'refund', value: 'Yes' }
        ] },

      { id: 'dow', type: 'barV', x: 64500, y: 22000, w: 35500, h: 37000,
        title: 'Revenue Distribution by Day of Week', fitHeight: 0.67,
        dim: 'dow', format: 'money', axis: false, colorBy: 'value', barWidth: 34,
        order: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        measure: { agg: 'sum', field: 'price' } },

      { id: 'trend', type: 'line', x: 0, y: 59000, w: 100000, h: 39500,
        title: 'Revenue Trend Over Time',
        dim: 'dom', format: 'money', axisTitle: 'Total Revenue', xTitle: 'Date of Journey',
        ticks: [0, 10000, 20000], xTicks: 31, fitHeight: 0.97,
        measure: { agg: 'sum', field: 'price' } }
    ]
  });
})();

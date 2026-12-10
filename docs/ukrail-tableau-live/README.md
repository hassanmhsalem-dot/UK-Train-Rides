# UK National Rail Rides - live Tableau dashboards

A standalone renderer for the four dashboards (and the story) in
`3-UK_Train_Rides_Tableau_Dashboard.twbx`. Plain ES5 JavaScript and SVG, no
framework, no build step, no network calls, no fonts or images to fetch.

## Files

```
ukrail-tableau-live/
  demo.html                     tabbed demo of all four dashboards + the story
  engine/ukrail-engine.js       chart + layout engine (registers window.UKRAIL)
  engine/ukrail-engine.css      base styles, quick filters, story player
  data/ukrail-data.js           the dataset, derived once from the .hyper extract
  dashboards/revenue-overview.js
  dashboards/passenger-ticketing.js
  dashboards/routes-stations.js
  dashboards/operations.js
  dashboards/story.js           story player (reuses the four dashboards)
```

Load order matters: data, engine, then the dashboard modules.

## Embedding

```html
<link rel="stylesheet" href="ukrail-tableau-live/engine/ukrail-engine.css">
<div id="rail" style="width:100%"></div>

<script src="ukrail-tableau-live/data/ukrail-data.js"></script>
<script src="ukrail-tableau-live/engine/ukrail-engine.js"></script>
<script src="ukrail-tableau-live/dashboards/revenue-overview.js"></script>

<script>
  var el = document.createElement('div');
  el.setAttribute('data-ukrail-dashboard', 'revenue-overview');
  document.getElementById('rail').appendChild(el);
  window.UKRAIL.mountAll();          // mounts every [data-ukrail-dashboard] on the page
</script>
```

Dashboard ids: `revenue-overview`, `passenger-ticketing`, `routes-stations`,
`operations`.

Each dashboard keeps the workbook's own canvas size (1257 x 534 px) and scales
itself to the width of its container, so it is responsive without reflowing:
put it in a container with a width and it fits. Height follows automatically.

`window.UKRAIL.mountAll()` is idempotent - calling it again will not mount the
same element twice. To swap dashboards, empty the container and append a new
element with a different id, then call `mountAll()` again.

### Story

The storyboard is a player rather than a canvas: it shows one story point at a
time and mounts the matching dashboard underneath.

```html
<script src="ukrail-tableau-live/dashboards/story.js"></script>
<script>
  window.UKRAIL.mountStory(document.getElementById('rail'), { start: 0 });
</script>
```

Arrow keys and the prev/next buttons move between points; the dots jump.

## Interaction

* **Click a mark** to filter the rest of the dashboard by that member, the way
  Tableau's dashboard action does. Clicking the same mark again clears it, and a
  "Filtered by ..." chip appears in the bottom-right corner with an x to undo.
  Esc clears everything.
* **Quick filters** in the title strip (dropdowns and the Departure Hour dual
  slider) filter every sheet on that dashboard.
* Cross-filtering and quick filters combine.

## Data pipeline

`3-UK_Train_Rides_Tableau_Dashboard.twbx` contains a Hyper extract
(`Data/TableauTemp/...hyper`, table `Extract.Extract`, 31,653 rows, 27 columns).
Hyper is not readable in a browser, so the data was exported once at build time
with Tableau's Hyper API (`tableauhyperapi`, `COPY ... TO STDOUT (FORMAT CSV)`)
and encoded into `data/ukrail-data.js` as dictionary-encoded columns:

* one value dictionary per categorical field, one integer array per field
* `window.UKRAIL_DATA = { fields: [...], rows: 31653, dict: {...}, ... }`
* 1.4 MB uncompressed, no external fetch at load time

Every measure (sums, averages, distinct counts, rates, top-N) is recomputed from
those rows at render time, so filters and cross-filters always show real
aggregates over the filtered rows, not pre-baked numbers.

Verified against the workbook and the project documentation: 31,653 tickets,
GBP 741,921 gross, GBP 38,702 refunds, GBP 703,219 net, 5.22% refund rate,
GBP 23.44 average price, class split 20.14 / 79.86, online 51.59 / station
48.41, and the per-day, per-route and per-station breakdowns.

## Fidelity notes

Layout comes from the workbook XML: every zone's x/y/w/h is read from the
dashboard element (Tableau units out of 100000, mapped onto the dashboard's own
pixel size), so positions, sizes and overlaps match the workbook rather than a
re-creation by eye. Colours come from the workbook's palettes; sheets with no
colour encoding use Tableau's default mark blue (#4E79A6), which is what the
original screenshots show on the Passenger dashboard.

Deliberate reproductions of workbook quirks (they are what the original shows,
so they are not bugs here):

* "Total Active Routes 3,922" is the row count of the top route row, not a
  distinct route count - the workbook's filter is scoped that way.
* "Delayed & Cancelled 31,653" counts all rows; there is no status filter.
* Average delay 3.2 is an average over non-null delays only.
* The revenue trend x-axis runs day-of-month 1-31 and joins across months.
* Stacked station bars are ordered Off-Peak, Anytime, Advance (the workbook's
  sort), not the legend order.

Known differences from the original screenshots:

* **Fonts.** The workbook uses Tableau's Benton Sans, which is proprietary and
  not inside the .twbx. The renderer uses a system sans stack, so glyph widths
  and some text positions differ by a pixel or two. No font files are vendored
  because there are none that can be redistributed.
* Charts are drawn as SVG, so hairline widths and anti-aliasing differ from
  Tableau's raster export.
* Tooltips are native SVG `<title>` tooltips, not Tableau's styled ones.
* The Operations Analysis dashboard has no screenshot anywhere in the repo or
  the project PDF, so its rendering is unverified against a picture; it is
  built from the workbook's zones, sheets and encodings like the others.

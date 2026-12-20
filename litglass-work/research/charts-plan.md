# Lit Glass — Dashboard & Chart Family: Plan (research only, nothing built yet)

> Scope: hero/KPI "Material" glass, a chart family (bar/pie and beyond), and a per-component **Data source** dialog for Dataverse-backed apps. The demo uses made-up data only and never calls Dataverse.
> Figures marked ~ are approximate and must be checked before a decision that depends on them.

---

## 1. Principles (every chart follows these)

1. **Data in the light, words above the glass.** Marks (bars, slices, dots) may be drawn as *emitted light behind glass*. Every label, number, axis tick and tooltip is crisp DOM/SVG text above the glass: never refracted, blurred or scaled. Text ≥ 4.5:1 against the worst-case pixel behind it; non-text marks ≥ 3:1 against their neighbours (WCAG 1.4.11).
2. **One question per chart.** Title = the takeaway ("Q3 revenue up 12%"), subtitle = what is measured and over what period. Use the FT Visual Vocabulary relationship (comparison, change over time, part-to-whole, distribution, correlation, flow, spatial) to pick the type, and let the component refuse misuse: no pie for non-additive data or > 6 slices, no truncated bar baseline.
3. **Direct labels over legends.** Label series at the line end, inside or next to the bar, or beside the slice. Show a legend only when direct labels would collide, and then put it in data order.
4. **Honest scales.** Bars and areas start at zero. Lines may zoom, with a visible axis break note. Use one unit per axis, and use small multiples instead of dual axes.
5. **Sorted by default.** Nominal categories sort by value (descending). Ordinal and time data keep their natural order. Long tails collapse into "Other (n)".
6. **Number formatting is a feature.** Locale-aware (Intl.NumberFormat), compact notation (1.2M) on axes, full precision in tooltips and the table. Currency comes from the Dataverse currency (code and precision), and % has fixed decimals. Ticks use nice-number steps.
7. **Colour: few, meaningful, colour-blind safe.** Default 1 accent + neutral grey ("highlight one, mute the rest"). Categorical palette is max 6 hues, built from a CVD-safe base (Okabe–Ito ordering) and re-tuned into two light families: **Warm** (1800–3000K: amber, ember, honey, rose-copper, plus a cool slate for contrast) and **Spectrum** (hue-spaced, equal-lightness OKLCH). Never rely on colour alone. Add pattern or position, a direct label and a shape for scatter. Dataverse option-set colours are honoured, with an automatic contrast fix.
8. **Keyboard and screen reader first-class.** The chart is one tab stop (`role="application"` or `group` + `aria-roledescription="chart"`). Arrow keys move between datums (←/→ within a series, ↑/↓ across series), and Home/End jump to the ends. Focused datum = visible focus ring + live-region readout ("March, Revenue, $1.2M, +8% vs Feb"). Every chart carries an accessible summary (auto-generated: range, max, min, trend) and a **"View as table"** toggle that renders a real `<table>`, which is also the no-JS/print fallback.
9. **Tooltips are optional, not required.** Everything critical is already labelled. The tooltip/details panel opens on hover *and* focus, and it's dismissable (Esc), hoverable and persistent (WCAG 1.4.13).
10. **Motion restraint.** One short entrance (≤ 300 ms, bars grow from the baseline, no bounce) and value-to-value transitions on data change. `prefers-reduced-motion` → no animation. Lights stay static (no pulsing or breathing).
11. **Responsive by measurement.** ResizeObserver drives layout. Under ~320 px: drop gridlines, thin ticks, switch horizontal-bar labels above bars, and turn a legend into direct labels or a table. Touch targets ≥ 24 px (hit areas larger than the marks).
12. **States designed, not forgotten.** Loading (skeleton shimmer only if motion is allowed), empty ("No records match these filters", with a link to the Data source dialog), error, partial ("showing first 50,000 records"), and stale timestamp.

---

## 2. Component list

Legend: **Data** = shape the component needs (after the adapter has aggregated). **Glass** = how the Lit Glass light/glass is used.

### Tier 1 — ship first (covers ~80% of business dashboards)

| Component | Use when / not when | Best-in-class choices | Data | Glass |
|---|---|---|---|---|
| **KPI card** | One headline number with context. Not for > 4 related numbers (use a table or bar). | Value + unit, delta vs comparison period (▲/▼ + sign + colour, never colour alone), optional target ("82% of 1.5M goal"), sparkline (no axes, end-dot labelled), "as of" time. Big number uses tabular numerals. | `{value, unit/currency, compare?, target?, series?[{t,v}]}` | Heavy "Material" glass slab (see §3). Sparkline drawn as a thin light filament behind the glass, value text crisp on top. |
| **Bar / column** (single, grouped ≤ 3, stacked, 100%-stacked, diverging) | Comparing categories, ranking, counts by option set. Horizontal when labels are long or there are > 7 categories. Not for continuous time with many points (use line). | Sorted, zero baseline, direct value labels at bar ends (hide axis when labelled), rounded **end** cap only (squircle radius ≤ ½ bar width, flat at baseline), gap 30–40% of band, highlight + mute, "Other" bucket, optional target tick and average line. Stacked: max 4 segments, order consistent with the legend. | `[{category, value, series?}]` | **Bars = emitted light seen through frosted glass**: each bar is a light strip in the WebGL light layer, with soft edges from refraction and the base anchored at the glass baseline. Value labels and axis are SVG above the glass, and the plot glass is "Clear" (light refraction) so the bar lengths stay exact. Fallback: SVG bars with a subtle inner gradient. |
| **Line / area** (with sparkline variant) | Change over time, trends, 1–5 series. Not for unordered categories. | Direct end labels, current-value dot, light gridlines (horizontal only), sensible time ticks (Intl date, timezone-aware), gaps for null (not zero), optional band for target/range, crosshair + vertical readout. | `[{t, value, series?}]` | Line = a single glowing filament in the light layer, *or* crisp SVG stroke over glass (default for > 2 series, for legibility). Area fill = faint light wash under glass. |
| **Donut / pie** | Part-to-whole with ≤ 5 slices (6 hard max) of a total that sums to 100%. Best with 2–3 parts or one emphasised share. Not for comparisons across time, negative values or multi-select data. | Donut by default with the **total or key % in the centre**. Slices sorted descending from 12 o'clock clockwise, 1–2 px gaps (glass-coloured), small corner rounding, direct labels (name + %) outside with leader lines, "Other" merge. Auto-suggest "Switch to bar" when the rules fail. | `[{category, value}]` (all ≥ 0) | Ring = arcs of coloured light behind a squircle glass disc. The centre number sits on a small Material-glass puck. |
| **Bullet / progress** (bar + ring variants) | Actual vs target vs qualitative ranges (Few's bullet graph). Ring variant only for a single %, e.g. completion. | Thin measure bar, target tick, 2–3 grey range bands, label + value on the left. Ring: one arc, value in the centre, no 3D. | `{value, target, ranges?[], max}` | Measure = light strip and target = crisp DOM tick. The ring arc can be a light arc under clear glass. |
| **Data table + sparkline cells** | When people need exact values or lookup. Also the a11y fallback for every chart. | Right-aligned tabular numerals, inline bars/sparklines per row, sortable headers, sticky header. Reuses the existing data-table component. | rows | Glass panel. In-cell bars use the same light language as the bar chart. |

### Tier 2 — high value, slightly more specialised

| Component | Use when / not when | Best-in-class choices | Data | Glass |
|---|---|---|---|---|
| **Scatter / bubble** | Correlation between two measures (e.g. deal size vs days open), outlier spotting. Not for > ~5k points in SVG (switch to canvas). | Quadrant lines (median/target) with quadrant labels, labelled outliers, optional trend line + r, bubble area (not radius) ∝ value, shape + colour for the series. Keyboard: arrow keys move to the nearest neighbour (spatial index). | `[{x, y, size?, group?, label}]` | Points = tiny light points (stars) behind clear glass; focused/selected points get a crisp DOM ring above the glass. |
| **Funnel** (bar-style, not a trapezoid) | Sales pipeline stages (option-set ordered), conversion. | Horizontal bars per stage, aligned left or centred, with stage-to-stage conversion % between bars and overall conversion in the header. | `[{stage, value}]` ordered | Light bars. Conversion % chips on small glass pills. |
| **Calendar heatmap** | Activity or volume per day over months (cases opened, sales calls). | Weeks × weekday grid, single-hue sequential scale (5 steps, perceptual), month labels, weekday labels on alternating rows, totals per week/month. Keyboard grid navigation. | `[{date, value}]` | Cells = light tiles under textured glass, like a lit window grid. Sequential scale uses light **intensity** (luminance), which suits blackbody light naturally. |
| **Waterfall** | How a start value becomes an end value (budget → actual, MRR bridge). | Floating bars with connector lines, totals as solid full bars, +/− coloured with a sign label, subtotals. | `[{label, delta, isTotal?}]` | Positive = warm light, negative = cool slate light, totals = neutral white light. |
| **Treemap** | Part-to-whole with many categories or a hierarchy (revenue by region → account). Not when precise comparison matters. | Squarified layout, labels only where they fit (else on focus), 2 levels max, drill-in with breadcrumb. | `[{path[], value}]` | Tiles = light panels separated by glass mullions (gaps). |
| **Small multiples** (wrapper) | Same chart per category (per region, per owner) instead of cramming series. | Shared scales by default, consistent ordering, one title. | any + `facet` | Grid of light-glass tiles. |
| **Dumbbell / slope / lollipop** | Before→after or A vs B per category (this year vs last, target vs actual). Lollipop = lighter alternative to a bar for many categories. | Sorted by change, direct labels at both ends, colour shows direction. | `[{category, a, b}]` | Dots = light points, connector = faint filament. |
| **Timeline / Gantt** | Project tasks, contract periods, case SLA windows. | Time axis with a "today" line, bars with rounded ends, milestones as diamonds, swimlanes by option set, dependency lines optional. | `[{label, start, end, group?, milestone?}]` | Bars = light strips. The "today" line = a crisp DOM line (the one deliberate bright line). |

### Tier 3 — showcase / situational

| Component | Use when | Best-in-class choices | Data | Glass |
|---|---|---|---|---|
| **Network / relationship graph** (force-directed) | Relationships between records (accounts ↔ contacts ↔ opportunities via lookups), with up to ~300 nodes. | Pre-settled layout (simulation runs offline or until stable, then **static**, consistent with static lights), node size = measure, labels for the top-N plus focus, neighbour highlight on focus, keyboard: Tab through nodes by importance, arrows to neighbours, plus an adjacency-list table fallback. | `{nodes[{id,label,group,value}], links[{source,target,value}]}` | Nodes = light points, edges = faint filaments: a literal **"constellation"** behind glass. Selected node and its labels crisp above. |
| **Constellation map** (radial/cluster layout) | Showing groups and their members (e.g. accounts clustered by industry around a hub) when the exact topology matters less than membership. | Deterministic radial/cluster layout (no physics jitter), cluster labels on glass pills, connections only to cluster hubs (avoids hairballs). | same as network, or `[{id, cluster, value}]` | The signature Lit Glass visual: a star field of warm/spectrum points seen through glass. |
| **Sankey** | Flows between stages or categories (lead source → stage → won/lost). | ≤ 3 columns, ≤ ~12 nodes per column, link opacity low with focus-to-highlight, value labels on nodes. | `{nodes, links}` | Links = translucent light ribbons. |
| **Chord / arc diagram** | Mutual flows among a few groups (team handoffs). Arc diagram scales to more nodes on one axis. | ≤ 8 groups for chord, sorted arcs, hover/focus isolates one group. | matrix or links | Arcs of light around a glass ring. |
| **Beeswarm / strip / box** | Distribution of one measure (deal sizes, resolution times) with outliers visible. | Dodge layout, median line, IQR band, labelled extremes. | `[{value, group?, label}]` | Dots as light points. |
| **Gauge (semicircle)** | Only when product owners insist. Prefer bullet. | Single arc, target tick, value in the centre. No needle skeuomorphism. | `{value, min, max, target}` | Light arc under glass. |
| **Map (choropleth / point)** | Regional data (address columns, countries/states). | Equal-area projection, sequential single hue, labelled top regions, table fallback. Needs boundary data (TopoJSON, ~50–200 KB), so load lazily. | `[{regionCode, value}]` or `[{lat, lon, value}]` | Lit regions under glass ("city lights at night"). |

---

## 3. Hero text & KPI "Material" glass — 3 options

All options: text is real DOM above the glass layer, never refracted. Heavy glass is reserved for 1–4 hero/KPI surfaces per view and is never used on buttons. Contrast is checked against the brightest light pixel the glass can sit over (the design system computes this from known light positions, because the lights are static).

**A. "Slab" (recommended default).** A thick squircle slab: high refraction index, strong edge bevel/caustic highlight, deep frost (blur radius about 3× the regular glass), a slight inner tint toward the mode's surface colour so text contrast is guaranteed. The hero number is large (clamp 40–72 px) in tabular figures, with a label, delta chip and sparkline. A light (warm or spectrum) sits behind and slightly off-centre, so the slab glows at one edge only. Fits all KPI tiles.

**B. "Lens".** The headline sits over a clear, magnifying lens with less frost, so the light shape behind is visibly bent through the thick glass. The number sits on an inner frosted "puck" (a nested glass layer) for contrast. More dramatic. Best for one hero per page (e.g. "Total pipeline") and for donut centres.

**C. "Etched / engraved".** Heavy frosted glass. The headline text is *cut* into the surface: crisp text with a 1-px inner highlight and shadow that reads as engraved (text itself unblurred). Light passes through the slab evenly, giving a calm, premium look. Best for page heroes ("Good morning — 12 cases need you") and section headers. Lowest visual noise.

KPI card anatomy (any option): label (top, 14 px) · value (hero) · delta chip (▲ 12.4% vs last month; sign + icon + colour) · target bar or ring (optional) · sparkline (optional) · footer "as of 09:30 · Opportunities, Open" · ⋯ menu → *Data source…*, *View as table*, *Copy value*.

---

## 4. Data source dialog

### Flow (one dialog, stepwise sections with live preview on the right)
1. **Table**: searchable list of tables from the adapter (display name + logical name, icon, record count if cheap).
2. **Measure**: Count of rows (default) | Sum / Avg / Min / Max of a numeric/currency column | Distinct count of a column | Ratio (measure A ÷ measure B, e.g. win rate). Only type-valid aggregations are offered.
3. **Group by (dimension)**: Choice/option set (uses option order and colours), Yes/No, lookup (owner, account…, shows the primary name), date bucketed (day/week/month/quarter/year, fiscal-year option), numeric binned. Optional second group = series/stack/facet. Top N + "Other".
4. **Filters**: row builder (column · operator · value), with type-aware operators (choice: in/not in; lookup: equals/is me/my team; date: relative "last 30 days", "this fiscal quarter"; text: contains/begins with; null checks). AND groups with optional OR group. Option to start from an existing system or personal view (the adapter supplies the list).
5. **Time range**: which date column (created on, closed on, custom) + range (relative presets, custom absolute) + **comparison** (previous period, same period last year, none). Feeds KPI deltas.
6. **Display**: chart type (only types valid for the shape, with others greyed out and a reason), sort, number format (auto from column: currency/decimal/percent/duration), target value or target column, colour mode (option-set colours | Lit palette | single accent).
7. **Preview**: live chart + the first rows of the aggregated table + query summary in plain English ("Sum of Est. Revenue of open Opportunities, by Stage, created in the last 90 days"). Warnings: too many categories for pie, row limit hit, mixed currencies.
8. **Save**: Save / Cancel / Reset. Config is serialised to JSON and emitted as a `change` event; persistence is the app's job (e.g. a user-settings table or local storage in the demo).

### Dataverse type handling
- **Choice / option set (incl. multi-select, status, state):** labels in the user's language. **Colours from `OptionMetadata.Color` (hex)**, passed through by the adapter, then a contrast/CVD fix: nudge lightness until ≥ 3:1 vs neighbours and the background, and keep the hue. Order = option order (not alphabetical) for ordinal choices like stage. Multi-select: counts per option, with a warning that the total exceeds the row count (so no pie).
- **Lookup / customer / owner:** group by ID, display primary name. Polymorphic lookups show the entity type as a prefix. "Me / my team" filters are resolved by the adapter.
- **Currency:** aggregate in **base currency** by default (`*_base` columns) to avoid mixing. Option: transaction currency when all rows share one. Format with the currency's code and precision via Intl.
- **Dates:** respect the column behaviour (User Local / Date Only / Time-Zone Independent). Bucket in the *user's* time zone for User Local, and never shift Date Only. Fiscal-year settings come from the adapter. Relative ranges map to Dataverse's built-in operators (last-x-days, this-fiscal-quarter…).
- **Numbers / duration / whole-number formats:** precision from metadata. Duration is shown as h/m.
- **Limits:** server-side aggregation (FetchXML aggregate or Web API `$apply=groupby/aggregate`) is preferred. Aggregate queries have a record limit (~50,000 by default), so the dialog shows a "partial data" state when it's hit.

### Adapter interface (apps implement it; design system ships only a mock)
```js
LitGlass.data.registerAdapter({
  async listTables()                          // [{name, label, icon?}]
  async describeTable(name)                   // {primaryName, columns:[{name,label,type,format,
                                              //   options?:[{value,label,color,order}], target?:[tables], dateBehavior?}]}
  async listViews?(table)                     // [{id,label,kind:'system'|'personal'}]
  async query(spec, {signal})                 // spec = saved config (below) -> {rows:[{key,label,color?,value,series?}],
                                              //   total?, compare?, truncated?, currency?, asOf}
  async context?()                            // {userId, teamIds, locale, timeZone, fiscal:{startMonth,...}, baseCurrency}
});
// Demo: LitGlass.data.mockAdapter(seed) — fake "Opportunities", "Cases", "Accounts" tables with option-set colours.
```
Saved config (stable JSON, versioned):
```json
{ "v":1, "table":"opportunity",
  "measure":{"agg":"sum","column":"estimatedvalue_base"},
  "groupBy":[{"column":"stepname"},{"column":"ownerid","top":5}],
  "filters":{"and":[{"column":"statecode","op":"eq","value":0}]},
  "time":{"column":"createdon","range":"last-90-days","compare":"previous-period"},
  "display":{"type":"bar","sort":"value-desc","color":"optionset","target":1500000} }
```

---

## 5. Implementation approach

**Recommendation: hand-written SVG renderer + a few tiny vendored d3 utilities (ISC), with marks optionally mirrored into the existing WebGL light layer. No charting framework dependency.**

| Option | Licence | Size (min+gz, ~) | Verdict |
|---|---|---|---|
| Hand-written SVG core (scales, ticks, axes, bar/line/arc/layout) | own | ~15–25 KB for Tier 1 | **Yes.** Full control of a11y, glass integration and text crispness. |
| Vendored d3 pieces: `d3-scale`/`d3-array` ticks, `d3-shape` arcs/curves, `d3-hierarchy` (treemap), `d3-sankey`, `d3-force` (offline layout only) | ISC (check each module's LICENSE; d3-sankey is BSD-3) | ~3–12 KB each | **Yes, selectively**, bundled into the classic script (no ESM at runtime). |
| Observable Plot | ISC | ~70–100 KB + d3 | No: great API, but SVG output is hard to wire into glass/light layers and per-datum keyboard focus. Borrow its *encode* API ideas. |
| uPlot | MIT | ~45–50 KB min | Optional for Tier 3 high-density time series (canvas). No built-in keyboard a11y. |
| Chart.js | MIT | ~60–70 KB | No: canvas only, weak text/a11y control. |
| ECharts | Apache-2.0 | large (~300 KB+ full) | No: too heavy, own theming model. Licence OK but not preferred. |
| visx | MIT | React | No (framework). |
| Highcharts | commercial | — | Exclude (licence). Useful as an *a11y reference* (keyboard nav, sonification, table). |

**Rendering split:**
- **SVG** (default): marks, axes, labels, focus rings, hit areas. Accessible DOM, crisp text, prints.
- **Light-layer mirroring** (opt-in `light: true`): the chart exports mark geometry (rects, arcs, points, polylines) to the Lit Glass WebGL light layer, which renders them as emitted light *behind* the glass. The SVG marks then become transparent hit and focus shapes, with text still in SVG above. Rebuilds happen only on data/resize (lights are static otherwise).
- **Canvas** fallback only for > ~3–5k points (scatter, beeswarm, network). Keyboard nav uses a quadtree plus an offscreen focus overlay in SVG.
- **No WebGL / reduced transparency / forced-colors:** plain SVG with system colours (forced-colors media query), still fully legible.

**API sketch**
```js
const chart = LitGlass.chart(el, {
  type: 'bar',                    // 'kpi'|'bar'|'line'|'area'|'donut'|'bullet'|'scatter'|'funnel'|'heatmap'|'waterfall'|'treemap'|'network'|...
  data: rows,                     // or: source: savedConfig  (resolved via registered adapter)
  encode: { x: 'label', y: 'value', color: 'series', label: 'value' },
  orient: 'horizontal', sort: 'value-desc', stack: false, top: 8,
  format: { value: { style: 'currency', currency: 'EUR', notation: 'compact' } },
  target: 1500000, compare: 'previous-period',
  palette: 'warm' | 'spectrum' | 'optionset' | 'accent',
  light: true,                    // render marks as light behind glass
  glass: 'clear' | 'frost' | 'material',
  title: 'Pipeline by stage', summary: 'auto',
  table: 'toggle',                // 'toggle'|'visible'|'hidden-sr'
  configurable: true,             // ⋯ menu -> Data source dialog
  onSelect: d => {}, onConfigChange: cfg => {}
});
chart.update({ data }); chart.setConfig(cfg); chart.toTable(); chart.destroy();
LitGlass.kpi(el, { value, compare, target, series, variant: 'slab'|'lens'|'etched', source? });
LitGlass.dataSourceDialog({ adapter, config, allowedTypes }).open().then(cfg => ...);
```
Also declarative: `<div data-lg-chart='{"type":"donut",...}'>` auto-initialised, matching the bundle's existing pattern.

---

## 6. Plan options

| Option | Includes | Rough effort* |
|---|---|---|
| **A. Essentials first** | Core (scales/axes/format/a11y/table fallback/tooltip), KPI card (Slab), bar/column (all variants), line/area/sparkline, donut, bullet/progress, Data source dialog + mock adapter, light-layer mirroring for bar/donut/sparkline, demo dashboard page. | ~2–3 focused sessions |
| **B. Showcase** *(recommended)* | A + hero text (Slab/Lens/Etched), scatter/bubble, funnel, calendar heatmap, waterfall, small multiples, **constellation map** as the signature visual. | ~4–5 sessions |
| **C. Full family** | B + treemap, dumbbell/slope/lollipop, timeline/Gantt, network graph, sankey, chord/arc, beeswarm/box, gauge, choropleth (lazy-loaded boundaries), canvas mode for large data. | ~8–10 sessions |

*Session = one agent work block including tests and an a11y check (keyboard walk, contrast audit against light positions, Chartability's 14 critical tests).

Suggested sequencing inside any option: core + a11y harness → KPI → bar → donut → line → Data source dialog → light mirroring → the rest.

---

## 7. Sources
- FT Visual Vocabulary — https://github.com/Financial-Times/chart-doctor/tree/main/visual-vocabulary
- Datawrapper: pie charts — https://www.datawrapper.de/blog/pie-charts ; what to consider for a pie — https://www.datawrapper.de/academy/what-to-consider-when-creating-a-pie-chart ; donut docs — https://www.datawrapper.de/docs/how-to-create-a-donut-chart
- Observable, "The truth about pie charts" — https://observablehq.com/blog/truth-about-pie-charts
- Observable Plot docs — https://observablehq.com/plot/
- Elastic EUI part-to-whole guidance (≤ 6 slices) — https://eui.elastic.co/docs/dataviz/types/part-to-whole-comparisons/
- CDC COVE pie/donut guidance — https://www.cdc.gov/cove/data-visualization-types/pie-and-donut-charts.html
- Atlassian pie chart guide — https://www.atlassian.com/data/charts/pie-chart-complete-guide
- IBM Carbon data visualization — https://carbondesignsystem.com/data-visualization/getting-started/
- Apple HIG, Charts — https://developer.apple.com/design/human-interface-guidelines/charts
- Material Design data visualization — https://m2.material.io/design/communication/data-visualization.html
- Stephen Few, Bullet Graph Design Spec — https://www.perceptualedge.com/articles/misc/Bullet_Graph_Design_Spec.pdf
- Chartability (heuristics) — https://chartability.fizz.studio/ ; paper — https://dig.cmu.edu/publications/2022-chartability.html ; EU guide — https://data.europa.eu/apps/data-visualisation-guide/intro-to-chartability
- W3C WAI complex images tutorial — https://www.w3.org/WAI/tutorials/images/complex/ ; WCAG 1.4.11 non-text contrast — https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html ; 1.4.13 content on hover/focus — https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html
- Highcharts accessibility module (reference only) — https://www.highcharts.com/docs/accessibility/accessibility-module
- Okabe–Ito colour-blind-safe palette — https://jfly.uni-koeln.de/color/
- Dataverse OptionMetadata (Color hex) — https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/reference/optionmetadata
- Dataverse aggregation with FetchXML — https://learn.microsoft.com/en-us/power-apps/developer/data-platform/fetchxml/aggregate-data
- uPlot (MIT) — https://github.com/leeoniya/uPlot ; d3 (ISC modules) — https://github.com/d3/d3

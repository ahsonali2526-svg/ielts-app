# Charts handoff: exam visuals, maps and dashboard graphics (`src/graphics/charts/**`)

Everything is hand-built SVG (no chart library), themed by CSS variables, responsive by measuring its container,
and accessible (named `role="img"` roots, hidden data tables, keyboard-operable map letters). Import from
`@/graphics/charts` only. Gallery: **`/dev/charts`** (add `?s=exam | process | maps | icons | dashboard` to show one
section). Screenshots of all four modes (desktop and phone, light and dark), plus map review mode:
`/tmp/c9-shots/charts/review/`.

## What there is

| Export | For |
|---|---|
| `ChartView` | Any Writing Task 1 visual from a `ChartSpec` (line, bar, pie, table, process, maps) |
| `LineChart` `BarChart` `PieChart` `TableChart` `ProcessDiagram` `MapsView` | The per-kind renderers `ChartView` picks from (use `ChartView` unless you need one directly) |
| `MapDiagram` | One `MapSpec` map: listening map labelling (A-J letters, click, review answers) and plain plans |
| `RadarChart` `Heatmap` `Sparkline` `TrendChart` `BandGauge` `Donut` `BarList` | Dashboard / progress graphics |
| `niceTicks` `niceDomain` `niceStep` `linearScale` `bandScale` `pointScale` `formatNumber` `formatTick` `axisTitle` `clamp` | Pure scale and number helpers |
| `arcPath` `sectorPath` `pieSlices` `roundedPercents` `linePath` `smoothPath` `areaPath` `polygonPath` `polar` `roundedBarPath` `spreadLabels` | Pure SVG geometry helpers |
| `Legend` `seriesColor` `PROCESS_ICON_PATHS` `MAP_ICON_PATHS` | Building blocks if you draw something of your own |
| types: `ChartViewProps` `MapDiagramProps` `RadarAxis` `RadarChartProps` `HeatmapProps` `SparklineProps` `TrendChartProps` `TrendPoint` `BandGaugeProps` `DonutProps` `DonutSegment` `BarListItem` `BarListProps` `ChartTone` `LegendItem` `ChartSpec` `MapSpec` `MapFeature` `LineSpec` `BarSpec` `PieSpec` `TableSpec` `ProcessSpec` `MapsSpec` `ExamChartProps` | |

## Exam visuals

```ts
ChartView(props: { spec: ChartSpec; className?: string; hideTitle?: boolean; interactive?: boolean })
```

```tsx
import { ChartView } from '@/graphics/charts';

<ChartView spec={task.visuals[0]} />                  // title, legend, drawing, hidden data table
<ChartView spec={task.visuals[0]} hideTitle />        // your PageHeader already shows the title
<ChartView spec={spec} interactive={false} />         // no hover read-outs (strict mock exam)
```

- **Line**: colour + marker shape per series, plus a dash pattern from four series up (readable in greyscale and
  for colour-blind learners). Nice ticks, light gridlines, axis titles with the unit (`%`/`£` ride on every tick,
  long units such as "thousands" go in the axis title), a wrapping legend, direct end-of-line names when the
  chart is at least 560px wide, crosshair + tooltip on hover/touch. Time axes thin their labels on phones.
- **Bar**: grouped (default), `stacked`, `horizontal`. One honest zero baseline, 2px surface gaps, rounded data
  ends, value labels when the bars are wide enough (inside stacked segments when they fit). Category labels wrap,
  then angle. A vertical chart too dense for its width (phones) is drawn horizontally automatically. Negative
  values grow down (or left) from zero, and their value labels get their own room clear of the category names.
- **Pie**: 1-3 pies side by side from about 440px, stacked below that. A label keeps the same colour in every pie.
  Percentages inside big slices, leader lines for small ones; a single pie on a wide screen gets its legend (with
  figures) beside it. Values that already sum to 100 print as written; raw amounts become whole percentages that
  always sum to exactly 100.
- **Table**: a real `<table>`: right-aligned tabular numbers with aligned decimals, years without separators,
  typed hyphens in number columns shown as true minus signs ("-2%" becomes "−2%"), zebra rows, sticky header and
  first column, horizontal scroll inside a focusable, labelled region on phones.
- **Process**: `linear` snakes numbered step cards (icon tile, label, detail) across 1-4 columns with arrows; every
  second row runs right to left. `cycle` sits the steps round a ring with curved arrows and a faint track; below
  about 520px it becomes a column with a return arrow. All 41 `PROCESS_ICONS` keys have a glyph; an unknown or
  missing key draws a neutral dot.
- **Maps** (`kind: 'maps'`): one or two `MapDiagram`s with numbered captions, side by side from `md`.

## MapDiagram

```ts
MapDiagram(props: {
  spec: MapSpec;
  showLetters?: boolean;                    // default true
  highlightLetter?: string;                 // the selected letter (gold, raised)
  onLetterClick?: (letter: string) => void; // makes the letters real <button>s (Tab, Enter, Space; 44px hit area)
  answers?: Record<string, string>;         // review mode: letter -> name to reveal
  label?: string;                           // accessible name (default: built from the map's names)
  className?: string;
})
```

```tsx
<MapDiagram
  spec={group.map}
  highlightLetter={answers[q]}
  onLetterClick={(letter) => onChange(q, letter)}
  answers={mode === 'review' ? Object.fromEntries(items.map((it) => [it.answer, it.label])) : undefined}
/>
```

- Draws every feature kind: roads (casing + fill, name along the road), dashed paths, railways with sleepers,
  rivers (soft blue, italic name), areas with a subtle pattern per `fill`, buildings (rounded, soft shadow, name
  inside or a letter badge), pictograms for all 18 `MAP_POINT_ICONS`, free labels, a pulsing "you are here" dot
  (hidden under reduced motion) and a compass rose.
- **Compass**: set in the corner with the least going on, before any name is placed. It may sit over a road or
  river, but never over a building, a mark or a named piece of ground; on a near tie it takes the top right.
- Scales to the container width (viewBox in real pixels). Text never drops below 12px. Labels are placed by a
  pure layout (`mapLayout.ts`): every name scores candidate spots (overlaps cost a lot, sitting on a road a
  little), then a repair pass lets crowded names trade places. Road and river names scan their line in small steps
  from the middle out, and step to either side (twice as far if a pictogram such as a bridge sits on the line).
  Point names also try spots hung off either side of their pictogram; a ground name that cannot fit inside its
  ground goes just outside it. A building whose name almost fits is grown a few pixels (never across a road). On a
  crowded phone map a minor name that would end up under a letter badge is left out rather than half hidden.
- Tests check the gallery maps: no name touches another name from 330px, and no name sits on the compass, a
  pictogram or a letter badge from 320px (the compass and pictograms stay clear down to 296px, a 360px phone with a
  padded card).
- **Review answers**: shown as green pills next to their letters when they all fit cleanly; otherwise (small
  phones) the map is drawn as normal and the answers are listed under it as letter chips. Button names always
  include the answer ("Position A: Tennis courts").
- Letter badges are an HTML overlay positioned in percentages, so the map can sit in any layout.

## Dashboard graphics

All take an optional `tone?: ChartTone` (`'skill'` default: the colour of the `.skill-*` scope they sit in;
or a skill name such as `'reading'`; or `'brand' | 'good' | 'bad' | 'warn' | 'info' | 'gold' | 'flame' | 'muted'`)
and `className`. Skill tones use the skill's own gradient (`--skill-from` to `--skill-to`); the other tones run
from a lighter mix of their colour to the colour, so a `tone="good"` gauge is green end to end. They animate in
(draw-in, grow, fade, staggered heatmap cells) and appear finished, with no staggered pop-in, under reduced motion
(system setting, unless `html[data-motion="full"]`, or `html[data-motion="reduce"]`).

```tsx
import { BandGauge, BarList, Donut, Heatmap, RadarChart, Sparkline, TrendChart } from '@/graphics/charts';

// RadarChart({ axes: { label; value; max? = 9 }[], compare?: number[], valueLabel? = 'You', compareLabel? = 'Target', formatValue? })
<RadarChart axes={[{ label: 'Listening', value: 7 }, { label: 'Reading', value: 6.5 }, { label: 'Writing', value: 5.5 }, { label: 'Speaking', value: 6 }]} compare={[7, 7, 7, 7]} />

// Heatmap({ days: Record<dayKey, number>, weeks?, endDay?, unit? }): weeks default = as many as fit, 8 to 53.
// A fixed `weeks` that cannot fit (53 on a phone) scales the drawing down to the box instead of overflowing it.
<Heatmap days={Object.fromEntries(Object.entries(useGame.getState().days).map(([k, d]) => [k, Math.round(d.seconds / 60)]))} unit="min" />

// Sparkline({ values, height? = 36, area? = true, label? })
<Sparkline values={readingBands} />

// TrendChart({ points: { at: ms; value }[], target?, yDomain?, label? = 'Band', height?, formatValue? })
<TrendChart points={attempts.flatMap((a) => (a.band === undefined ? [] : [{ at: a.at, value: a.band }]))} target={profile.targetBand} />

// BandGauge({ band: number | null, target?, label? = 'Overall band' })
<BandGauge band={bands.overall} target={profile.targetBand} />

// Donut({ segments: { label; value; tone? }[], centre?: ReactNode, size? = 168, thickness? = 18, legend? = true, formatValue?, label? })
<Donut segments={[{ label: 'Listening', value: 95, tone: 'listening' }, { label: 'Reading', value: 120, tone: 'reading' }]} formatValue={(v) => `${v} min`} />

// BarList({ items: { label; value; max?; tone?; hint? }[], sort? = 'desc', formatValue?, label? })
<BarList items={types.map((t) => ({ label: t.label, value: t.pct, max: 100, hint: `${t.count} questions` }))} formatValue={(v) => `${v}%`} />
```

Empty data is handled: `BandGauge band={null}` shows "No score yet", `TrendChart points={[]}` shows a friendly
prompt, `Sparkline values={[]}` a dotted rest line, `Heatmap days={{}}` an empty calendar, and a pie whose slices
are all zero draws a dashed outline. `TrendChart` drops the per-result dots after 40 results but still marks the
one being read.

## Colour and theming

- Every chart root has the class `c9-chart`, which defines the categorical series palette as `--c9-s1..--c9-s8`
  (slots 1-6 are the working set; 7-8 only appear in pies with 7-8 slices) plus the map palette
  (`--c9-map-*`). To re-tune globally set `--chart-1..--chart-8` on `:root` / `[data-theme="dark"]`.
- Colours are assigned in a fixed order and follow the entity, never its rank. The six working hues were checked
  with the dataviz validator against both surfaces (#ffffff and #141b36): all checks pass, worst adjacent CVD
  delta E 11.8 (light) and 10.1 (dark). On white, four light hues are under 3:1 contrast, so every chart pairs
  colour with visible labels, markers or dashes, a legend, and a hidden data table.
- Figures printed inside a fill (stacked segments, pie slices) use `--c9-on-1..8`: near-black on the light and
  mid-tone fills, white on the two deep ones (light theme slots 6 and 7). Every pairing is at least 4.5:1 in both
  themes. Process step numbers sit on `--c9-step` (a deeper accent) in white, 5.8:1 or better.
- Text always uses the text tokens (`--ink`, `--muted`), grids use `--line`, axes `--line-strong`. `--faint` is
  kept for decoration only (the cycle's centre glyph); every piece of text is at least `--muted`.

## Accessibility

- Each chart root is `role="img"` with a summarising `aria-label`; line, bar and pie charts add a visually hidden
  data table, processes a hidden ordered list, tables are real tables in a labelled scroll region.
- Hover read-outs are an enhancement only: every value they show is also in the hidden table.
- Map letters are buttons with `aria-pressed`, visible focus ring and 44px touch targets.

## Notes for other modules

- Writing Task 1 screens: render `task.visuals.map((v, i) => <ChartView key={i} spec={v} />)`; give the chart a
  card with `p-5`/`p-6` and let it fill the width. It measures its container, so it is fine inside flex/grid.
- Listening map labelling: `MapDiagram` with `onLetterClick` gives you the whole interaction; keep the answer
  state in your engine and pass `highlightLetter` back.
- Progress / home dashboards: everything takes plain numbers; no store access happens inside this module.
- Nothing here touches browser storage or network. No new dependencies were added.
- Tests: `npx vitest run src/graphics/charts` (10 files, 156 tests: scales, geometry, text measuring and
  wrapping, category-axis labels (flat, wrapped, thinned, angled), calendar maths, process and map layouts
  (including names against marks and compass placement), chart layouts (including negative bars), tone colours,
  sample validity against the frozen schema, render smoke tests with awkward data, and map keyboard behaviour).

## Known limits

- A 296px map (a 360px phone inside a padded card) of the park sample still lets "Mill Stream" run 2-3px under
  badge D: no spot along that short, bent stream is clear at 12px type. The name stays readable; give map cards
  less padding on phones (`p-4` or less) if a content map is as crowded.
- Hover read-outs (line crosshair, bar column, pie slice, heatmap day) are pointer and touch only. Keyboard and
  screen-reader users get the same figures from the hidden data table or the summary label.
- Radar ring values (3, 6) sit beside the top axis and can overlap the filled shape; they carry a surface halo so
  they stay legible.

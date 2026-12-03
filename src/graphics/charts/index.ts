/**
 * Charts and diagrams, hand-built in SVG (no chart library).
 *
 * Exam visuals (Writing Task 1, listening maps) render from the declarative specs in `@/content/schema`:
 *   <ChartView spec={chartSpec} />            line | bar | pie | table | process | maps
 *   <MapDiagram spec={mapSpec} onLetterClick={...} highlightLetter="C" />
 * Dashboard graphics take plain props:
 *   RadarChart, Heatmap, Sparkline, TrendChart, BandGauge, Donut, BarList
 *
 * See docs/handoff/charts.md for signatures and examples; the gallery lives at /dev/charts.
 */
export { ChartView, type ChartViewProps } from './ChartView';
export { LineChart } from './LineChart';
export { BarChart } from './BarChart';
export { PieChart } from './PieChart';
export { TableChart } from './TableChart';
export { ProcessDiagram } from './ProcessDiagram';
export { MapDiagram, MapsView, type MapDiagramProps } from './MapDiagram';

export { RadarChart, type RadarAxis, type RadarChartProps } from './RadarChart';
export { Heatmap, type HeatmapProps } from './Heatmap';
export { Sparkline, type SparklineProps } from './Sparkline';
export { TrendChart, type TrendChartProps, type TrendPoint } from './TrendChart';
export { BandGauge, type BandGaugeProps } from './BandGauge';
export { Donut, type DonutProps, type DonutSegment } from './Donut';
export { BarList, type BarListItem, type BarListProps } from './BarList';
export type { ChartTone } from './dash';

export { Legend, seriesColor, type LegendItem } from './shared';
export { PROCESS_ICON_PATHS, MAP_ICON_PATHS } from './icons';
export { niceTicks, niceDomain, niceStep, linearScale, bandScale, pointScale, formatNumber, formatTick, axisTitle, clamp } from './scale';
export { arcPath, sectorPath, pieSlices, roundedPercents, linePath, smoothPath, areaPath, polygonPath, polar, roundedBarPath, spreadLabels } from './geometry';
export type { ChartSpec, MapSpec, MapFeature, LineSpec, BarSpec, PieSpec, TableSpec, ProcessSpec, MapsSpec, ExamChartProps } from './types';

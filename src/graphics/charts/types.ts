/** Prop and spec types shared by the exam visuals. The specs themselves are defined (and frozen) in the content schema. */
import type { ChartSpec, MapFeature, MapSpec } from '@/content/schema';

export type { ChartSpec, MapFeature, MapSpec };
export type LineSpec = Extract<ChartSpec, { kind: 'line' }>;
export type BarSpec = Extract<ChartSpec, { kind: 'bar' }>;
export type PieSpec = Extract<ChartSpec, { kind: 'pie' }>;
export type TableSpec = Extract<ChartSpec, { kind: 'table' }>;
export type ProcessSpec = Extract<ChartSpec, { kind: 'process' }>;
export type MapsSpec = Extract<ChartSpec, { kind: 'maps' }>;
export type ProcessIconKey = NonNullable<ProcessSpec['steps'][number]['icon']>;
export type MapPointIconKey = Extract<MapFeature, { kind: 'point' }>['icon'];
export type MapAreaFill = Extract<MapFeature, { kind: 'area' }>['fill'];

export interface ExamChartProps<S> {
  spec: S;
  className?: string;
  /** Hide the built-in title when the screen already shows it. */
  hideTitle?: boolean;
  /** Hover / touch read-outs (default true). Turn off for strict exam conditions. */
  interactive?: boolean;
}

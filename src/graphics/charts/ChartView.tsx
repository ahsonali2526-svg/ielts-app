/** One entry point for every Writing Task 1 visual: picks the renderer from `spec.kind`. */
import { BarChart } from './BarChart';
import { LineChart } from './LineChart';
import { MapsView } from './MapDiagram';
import { PieChart } from './PieChart';
import { ProcessDiagram } from './ProcessDiagram';
import { TableChart } from './TableChart';
import type { ChartSpec } from './types';

export interface ChartViewProps {
  spec: ChartSpec;
  className?: string;
  /** Hide the built-in title when the screen already shows it. */
  hideTitle?: boolean;
  /** Hover / touch read-outs on line, bar and pie charts (default true). */
  interactive?: boolean;
}

export function ChartView({ spec, className, hideTitle, interactive }: ChartViewProps) {
  switch (spec.kind) {
    case 'line':
      return <LineChart spec={spec} className={className} hideTitle={hideTitle} interactive={interactive} />;
    case 'bar':
      return <BarChart spec={spec} className={className} hideTitle={hideTitle} interactive={interactive} />;
    case 'pie':
      return <PieChart spec={spec} className={className} hideTitle={hideTitle} interactive={interactive} />;
    case 'table':
      return <TableChart spec={spec} className={className} hideTitle={hideTitle} />;
    case 'process':
      return <ProcessDiagram spec={spec} className={className} hideTitle={hideTitle} />;
    case 'maps':
      return <MapsView spec={spec} className={className} hideTitle={hideTitle} />;
  }
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BandGauge, BarList, ChartView, Donut, Heatmap, MapDiagram, PROCESS_ICON_PATHS, MAP_ICON_PATHS, RadarChart, Sparkline, TrendChart } from './index';
import { ALL_SAMPLES, parkAnswers, parkMap } from './demo/samples';
import { MAP_POINT_ICONS, PROCESS_ICONS } from '@/content/constants';
import type { ChartSpec } from './types';

afterEach(cleanup);

/** Every id is unique, every url(#id) resolves, and nothing printed NaN or undefined. */
function expectSoundMarkup(container: HTMLElement) {
  const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
  const html = container.innerHTML;
  for (const m of html.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(m[1]);
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
}

describe('ChartView', () => {
  it.each(ALL_SAMPLES.map((s) => [s.kind, s.title, s] as const))('renders %s: %s', (_kind, title, spec) => {
    const { container } = render(<ChartView spec={spec} />);
    expectSoundMarkup(container);
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    const named = container.querySelectorAll('[role="img"][aria-label], [role="region"][aria-label]');
    expect(named.length).toBeGreaterThan(0);
    for (const el of named) expect((el.getAttribute('aria-label') ?? '').length).toBeGreaterThan(10);
  });

  it('gives line, bar and pie charts a data table for assistive technology', () => {
    for (const spec of ALL_SAMPLES.filter((s) => s.kind === 'line' || s.kind === 'bar' || s.kind === 'pie')) {
      const { container } = render(<ChartView spec={spec} />);
      const table = container.querySelector('.sr-only table');
      expect(table).not.toBeNull();
      expect(table?.querySelectorAll('tbody tr').length).toBeGreaterThan(1);
      cleanup();
    }
  });

  it('survives awkward data: flat lines, all-zero bars and pies, negatives, long names, ragged series', () => {
    const awkward: ChartSpec[] = [
      { kind: 'line', title: 'Flat', categories: ['A', 'B', 'C'], series: [{ name: 'Same', values: [4, 4, 4] }] },
      { kind: 'line', title: 'Below zero', unit: '°C', categories: ['Jan', 'Feb', 'Mar', 'Apr'], series: [{ name: 'Oslo', values: [-4.5, -3, 1, 6] }, { name: 'Rome', values: [8, 9] }] },
      { kind: 'bar', title: 'Nothing yet', categories: ['A', 'B'], series: [{ name: 'S', values: [0, 0] }] },
      { kind: 'bar', title: 'Change', stacked: true, categories: ['North', 'South'], series: [{ name: 'In', values: [5, -2] }, { name: 'Out', values: [-3, 4] }] },
      { kind: 'bar', title: 'Long names', horizontal: true, categories: ['A remarkably long category name that must wrap neatly', 'Short'], series: [{ name: 'S', values: [1200000, 3] }] },
      { kind: 'pie', title: 'Empty', pies: [{ title: 'None', slices: [{ label: 'A', value: 0 }, { label: 'B', value: 0 }] }] },
      { kind: 'process', title: 'Twelve', layout: 'cycle', steps: Array.from({ length: 12 }, (_, i) => ({ label: `Step ${i + 1}` })) },
    ];
    for (const spec of awkward) {
      const { container } = render(<ChartView spec={spec} />);
      expectSoundMarkup(container);
      cleanup();
    }
  });

  it('can hide the title when the screen shows it already', () => {
    const spec = ALL_SAMPLES[0];
    if (!spec) throw new Error('no sample');
    render(<ChartView spec={spec} hideTitle />);
    expect(screen.queryByText(spec.title, { selector: 'figcaption' })).toBeNull();
  });

  it('draws a pictogram for every process icon key and a dot for unknown keys', () => {
    for (const key of PROCESS_ICONS) expect(PROCESS_ICON_PATHS[key]).toMatch(/^M/);
    for (const key of MAP_POINT_ICONS) expect(MAP_ICON_PATHS[key]).toMatch(/^M/);
    const spec = {
      kind: 'process' as const, title: 'Mystery', layout: 'linear' as const,
      steps: [{ label: 'One', icon: 'leaf' as const }, { label: 'Two' }, { label: 'Three' }, { label: 'Four' }],
    };
    const { container } = render(<ChartView spec={spec} />);
    expectSoundMarkup(container);
    expect(container.querySelectorAll('ol.sr-only li')).toHaveLength(4);
  });
});

describe('MapDiagram', () => {
  it('makes letters keyboard-operable buttons when a click handler is given', () => {
    const onLetter = vi.fn();
    render(<MapDiagram spec={parkMap} onLetterClick={onLetter} highlightLetter="C" />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    const c = screen.getByRole('button', { name: 'Position C' });
    expect(c.getAttribute('aria-pressed')).toBe('true');
    expect(c.tagName).toBe('BUTTON');
    fireEvent.click(screen.getByRole('button', { name: 'Position F' }));
    expect(onLetter).toHaveBeenCalledWith('F');
    expect(screen.getByRole('group').getAttribute('aria-label')).toContain('Choose a letter');
  });

  it('is a single picture when letters are not interactive', () => {
    const { container } = render(<MapDiagram spec={parkMap} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Boating lake');
    expectSoundMarkup(container);
  });

  it('reveals answers, in the button names and on the map or in a list', () => {
    const { container } = render(<MapDiagram spec={parkMap} onLetterClick={() => undefined} answers={parkAnswers} />);
    expect(screen.getByRole('button', { name: 'Position A: Tennis courts' })).toBeTruthy();
    // jsdom has no layout, so the map is laid out at its fallback width; either way every answer is shown.
    for (const name of Object.values(parkAnswers)) expect(container.textContent).toContain(name);
  });
});

describe('dashboard graphics', () => {
  it('render with sensible accessible names', () => {
    const { container } = render(
      <div>
        <RadarChart axes={[{ label: 'Listening', value: 7.5 }, { label: 'Reading', value: 6.5 }, { label: 'Writing', value: 5.5 }, { label: 'Speaking', value: 6 }]} compare={[7, 7, 7, 7]} />
        <Heatmap days={{ '2026-11-20': 30, '2026-11-21': 10 }} endDay="2026-11-27" unit="min" />
        <Sparkline values={[5, 5.5, 6]} />
        <TrendChart points={[{ at: Date.UTC(2026, 9, 1), value: 5.5 }, { at: Date.UTC(2026, 10, 1), value: 6.5 }]} target={7} />
        <BandGauge band={6.5} target={7.5} />
        <Donut segments={[{ label: 'Listening', value: 30 }, { label: 'Reading', value: 10, tone: 'reading' }]} />
        <BarList items={[{ label: 'Multiple choice', value: 82, max: 100 }, { label: 'Matching', value: 54, max: 100 }]} />
      </div>,
    );
    expectSoundMarkup(container);
    const labels = [...container.querySelectorAll('[role="img"]')].map((el) => el.getAttribute('aria-label') ?? '');
    expect(labels).toEqual(expect.arrayContaining([
      expect.stringContaining('Skill profile. Listening 7.5 (target 7)'),
      expect.stringContaining('2 active days'),
      'Trend: rising from 5 to 6',
      expect.stringContaining('Band over time: 2 results'),
      'Overall band: 6.5 out of 9. Target 7.5.',
      expect.stringContaining('Listening 30 (75%)'),
    ]));
    expect(screen.getByRole('list', { name: 'Ranking' }).querySelectorAll('li')).toHaveLength(2);
  });

  it('have friendly empty states', () => {
    render(
      <div>
        <BandGauge band={null} />
        <TrendChart points={[]} />
        <Sparkline values={[]} />
      </div>,
    );
    expect(screen.getByText('No score yet')).toBeTruthy();
    expect(screen.getByText('Finish a practice set to start your trend.')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'No data yet' })).toBeTruthy();
    // Regression: the empty gauge used to read "no score yet out of 9".
    expect(screen.getByRole('img', { name: 'Overall band: no score yet.' })).toBeTruthy();
  });

  it('paint the gauge and trend gradients in the tone asked for', () => {
    const { container } = render(
      <div>
        <BandGauge band={6} tone="good" />
        <TrendChart points={[{ at: 1, value: 5 }, { at: 2, value: 6 }]} tone="warn" />
      </div>,
    );
    const stops = [...container.querySelectorAll('stop')].map((s) => s.getAttribute('style') ?? '');
    expect(stops.some((s) => s.includes('var(--good)'))).toBe(true);
    expect(stops.some((s) => s.includes('var(--warn)'))).toBe(true);
    expect(stops.some((s) => s.includes('--skill-from') || s.includes('--skill-to'))).toBe(false);
  });

  it('keeps a heatmap with a fixed number of weeks inside its box', () => {
    // jsdom measures nothing, so the chart lays out at its 640px fallback; 53 weeks cannot fit at the smallest
    // cell size there, and the drawing must widen its viewBox (and scale down) rather than spill out.
    const { container } = render(<Heatmap days={{}} weeks={53} endDay="2026-11-27" />);
    const view = container.querySelector('svg')?.getAttribute('viewBox')?.split(' ').map(Number) ?? [];
    const right = Math.max(...[...container.querySelectorAll('rect')].map((r) => Number(r.getAttribute('x')) + Number(r.getAttribute('width'))));
    expect(view[2]).toBeGreaterThanOrEqual(right);
  });
});

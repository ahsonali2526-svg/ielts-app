/**
 * Dev gallery for the charts module (route /dev/charts): every exam visual in every variant, the interactive
 * map, the icon sets and all dashboard graphics, with a light / dark switch.
 * Add ?s=exam | process | maps | icons | dashboard to the route to show one section only.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Eye, EyeOff, Moon, RotateCcw, Sun } from 'lucide-react';
import { cx } from '@/lib/cx';
import { BandGauge, BarList, ChartView, Donut, Heatmap, MAP_ICON_PATHS, MapDiagram, PROCESS_ICON_PATHS, RadarChart, Sparkline, TrendChart } from '../index';
import { addDays, toDayKey } from '../calendar';
import * as S from './samples';

type Theme = 'light' | 'dark';

function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  const set = document.documentElement.dataset.theme;
  if (set === 'dark' || set === 'light') return set;
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="space-y-4">
      <div>
        <h2 id={`${id}-title`} className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-[15px] text-muted">{note}</p>
      </div>
      {children}
    </section>
  );
}

function Demo({ tag, children, className, skill }: { tag: string; children: ReactNode; className?: string; skill?: string }) {
  return (
    <div className={cx('min-w-0 rounded-3xl bg-surface p-4 shadow-card sm:p-6', skill, className)}>
      <p className="mb-3 inline-flex rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">{tag}</p>
      {children}
    </div>
  );
}

function IconSheet({ icons }: { icons: Record<string, string> }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
      {Object.entries(icons).map(([key, d]) => (
        <li key={key} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 px-1 py-3 text-ink">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d={d} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-xs text-muted">{key}</span>
        </li>
      ))}
    </ul>
  );
}

/** Six months of believable practice minutes, the same on every render. */
function sampleDays(): Record<string, number> {
  const out: Record<string, number> = {};
  const today = new Date();
  let seed = 7;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 190; i += 1) {
    const r = rand();
    const recent = i < 60 ? 0.2 : 0.42;
    if (r > recent) out[toDayKey(addDays(today, -i))] = Math.round(8 + rand() * rand() * 70);
  }
  return out;
}

function sampleTrend(): { at: number; value: number }[] {
  const bands = [5, 5.5, 5, 5.5, 6, 5.5, 6, 6, 6.5, 6, 6.5, 7];
  const now = Date.now();
  return bands.map((value, i) => ({ at: now - (bands.length - 1 - i) * 6 * 86400000, value }));
}

export function ChartsGallery() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const [params] = useSearchParams();
  const only = params.get('s');
  const show = (id: string) => !only || only === id;
  const [letter, setLetter] = useState<string | undefined>('C');
  const [review, setReview] = useState(false);
  const days = useMemo(sampleDays, []);
  const trend = useMemo(sampleTrend, []);

  useEffect(() => {
    document.title = 'Charts gallery · Cloud Nine';
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <main className="mx-auto max-w-[1120px] space-y-10 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-ink">Design system</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Charts gallery</h1>
          <p className="mt-1 max-w-xl text-muted">Exam visuals, maps and dashboard graphics, all hand-built in SVG. Sample data is invented.</p>
        </div>
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-pressed={theme === 'dark'}
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink shadow-card transition hover:shadow-raised"
        >
          {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
      </header>

      {show('exam') ? (
        <Section id="exam" title="Exam visuals" note="Writing Task 1 charts, drawn from a ChartSpec. Hover or touch a chart to read exact values.">
          <div className="grid gap-5 lg:grid-cols-2">
            <Demo tag="Line, 1 series"><ChartView spec={S.lineSingle} /></Demo>
            <Demo tag="Line, 5 series: colour, marker and dash"><ChartView spec={S.lineFive} /></Demo>
            <Demo tag="Bar, grouped"><ChartView spec={S.barGrouped} /></Demo>
            <Demo tag="Bar, stacked"><ChartView spec={S.barStacked} /></Demo>
            <Demo tag="Bar, horizontal" className="lg:col-span-2"><ChartView spec={S.barHorizontal} /></Demo>
            <Demo tag="Bar, 1 series"><ChartView spec={S.barSingle} /></Demo>
            <Demo tag="Bar, values below zero"><ChartView spec={S.barChange} /></Demo>
            <Demo tag="Pie, 2" className="lg:col-span-2"><ChartView spec={S.pieTwo} /></Demo>
            <Demo tag="Pie, 1: legend beside it on wide screens" className="lg:col-span-2"><ChartView spec={S.pieOne} /></Demo>
            <Demo tag="Pie, 3" className="lg:col-span-2"><ChartView spec={S.pieThree} /></Demo>
            <Demo tag="Table" className="lg:col-span-2"><ChartView spec={S.table} /></Demo>
          </div>
        </Section>
      ) : null}

      {show('process') ? (
        <Section id="process" title="Process diagrams" note="Linear processes snake across the page. Cycles sit round a ring, or run down a column with a return arrow on small screens.">
          <div className="grid gap-5">
            <Demo tag="Process, linear, 7 steps"><ChartView spec={S.processLinear} /></Demo>
            <Demo tag="Process, cycle, 6 steps"><ChartView spec={S.processCycle} /></Demo>
          </div>
        </Section>
      ) : null}

      {show('maps') ? (
        <Section id="maps" title="Maps" note="Plans drawn from a MapSpec: a then-and-now pair for Writing Task 1, and a lettered map for listening.">
          <div className="grid gap-5">
            <Demo tag="Maps, then and now"><ChartView spec={S.mapsPair} /></Demo>
            <Demo tag="Map labelling, letters A to H" skill="skill-listening">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[15px] text-ink" aria-live="polite">
                  {letter ? <>You chose <strong className="font-display font-extrabold">{letter}</strong>{review ? `: ${S.parkAnswers[letter] ?? ''}` : ''}.</> : 'Choose a letter on the map.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setReview((v) => !v)} aria-pressed={review} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 text-sm font-semibold text-ink transition hover:bg-surface-2">
                    {review ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    {review ? 'Hide answers' : 'Show answers'}
                  </button>
                  <button type="button" onClick={() => setLetter(undefined)} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 text-sm font-semibold text-ink transition hover:bg-surface-2">
                    <RotateCcw size={16} aria-hidden="true" />
                    Clear
                  </button>
                </div>
              </div>
              <MapDiagram spec={S.parkMap} highlightLetter={letter} onLetterClick={setLetter} answers={review ? S.parkAnswers : undefined} label="Map of Riverside Park." />
            </Demo>
          </div>
        </Section>
      ) : null}

      {show('icons') ? (
        <Section id="icons" title="Icon sets" note="The pictograms behind process steps and map points. Content writers pick them by key.">
          <div className="grid gap-5">
            <Demo tag={`Process icons (${Object.keys(PROCESS_ICON_PATHS).length})`}><IconSheet icons={PROCESS_ICON_PATHS} /></Demo>
            <Demo tag={`Map point icons (${Object.keys(MAP_ICON_PATHS).length})`}><IconSheet icons={MAP_ICON_PATHS} /></Demo>
          </div>
        </Section>
      ) : null}

      {show('dashboard') ? (
        <Section id="dashboard" title="Dashboard graphics" note="For progress screens. They take the colour of the skill scope they sit in and animate in gently.">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Demo tag="BandGauge">
              <BandGauge band={6.5} target={7.5} />
            </Demo>
            <Demo tag="RadarChart, with target">
              <RadarChart
                axes={[{ label: 'Listening', value: 7.5 }, { label: 'Reading', value: 6.5 }, { label: 'Writing', value: 5.5 }, { label: 'Speaking', value: 6 }]}
                compare={[7, 7, 7, 7]}
              />
            </Demo>
            <Demo tag="Donut">
              <Donut
                label="Practice time by skill"
                formatValue={(v) => `${v} min`}
                centre={<><p className="font-display text-2xl font-extrabold leading-none tracking-tight text-ink">6h 20m</p><p className="mt-1 text-xs font-medium text-muted">this week</p></>}
                segments={[
                  { label: 'Listening', value: 95, tone: 'listening' },
                  { label: 'Reading', value: 120, tone: 'reading' },
                  { label: 'Writing', value: 70, tone: 'writing' },
                  { label: 'Speaking', value: 45, tone: 'speaking' },
                  { label: 'Vocabulary', value: 50, tone: 'vocabulary' },
                ]}
              />
            </Demo>
            <Demo tag="TrendChart, with target" className="md:col-span-2">
              <TrendChart points={trend} target={7} />
            </Demo>
            <Demo tag="BarList" skill="skill-reading">
              <BarList
                label="Accuracy by question type"
                formatValue={(v) => `${v}%`}
                items={[
                  { label: 'Multiple choice', value: 82, max: 100, hint: '34 questions' },
                  { label: 'True, False, Not Given', value: 61, max: 100, hint: '48 questions' },
                  { label: 'Matching headings', value: 54, max: 100, hint: '22 questions' },
                  { label: 'Sentence completion', value: 76, max: 100, hint: '41 questions' },
                  { label: 'Summary completion', value: 68, max: 100, hint: '19 questions' },
                ]}
              />
            </Demo>
            <Demo tag="Heatmap" className="md:col-span-2 lg:col-span-3" skill="skill-reading">
              <Heatmap days={days} unit="min" />
            </Demo>
            <Demo tag="Sparkline" className="md:col-span-2 lg:col-span-3">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {([
                  ['Listening', 'skill-listening', [5.5, 6, 6, 6.5, 6.5, 7, 7.5], '7.5'],
                  ['Reading', 'skill-reading', [6, 6, 5.5, 6, 6.5, 6.5, 6.5], '6.5'],
                  ['Writing', 'skill-writing', [5, 5.5, 5, 5.5, 5.5, 5.5, 5.5], '5.5'],
                  ['Speaking', 'skill-speaking', [6.5, 6, 6.5, 6, 6, 6, 6], '6.0'],
                ] as const).map(([name, scope, values, now]) => (
                  <div key={name} className={cx('rounded-2xl bg-skill-soft p-4', scope)}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold text-skill-ink">{name}</span>
                      <span className="font-display text-xl font-extrabold text-ink">{now}</span>
                    </div>
                    <Sparkline values={values} className="mt-2" />
                  </div>
                ))}
              </div>
            </Demo>
            <Demo tag="Empty states">
              <BandGauge band={null} target={7} />
            </Demo>
            <Demo tag="Empty states" className="md:col-span-1 lg:col-span-2">
              <TrendChart points={[]} target={7} />
            </Demo>
          </div>
        </Section>
      ) : null}
    </main>
  );
}

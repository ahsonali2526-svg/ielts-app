import { ArrowRight, History, RotateCcw } from 'lucide-react';
import type { MockTestEntry } from '@/content';
import { manifest } from '@/content';
import { Badge, BandBadge, Button, Card, SKILL_META, SkillScope, cx } from '@/ui';
import { SECTION_ORDER, SECTION_LABEL } from '../logic/constants';
import type { TestHistory } from '../logic/history';
import { scopeLabel } from '../logic/plan';
import { runnerPath } from '../paths';
import type { Resume } from './useResume';

interface TestCardProps {
  test: MockTestEntry;
  history: TestHistory | undefined;
  resume: Resume | undefined;
  suggested: boolean;
}

/** Reading passage titles make each test recognisable at a glance. */
function passageTitles(test: MockTestEntry): string[] {
  return test.reading.flatMap((id) => manifest.reading.find((r) => r.id === id)?.title ?? []);
}

export function TestCard({ test, history, resume, suggested }: TestCardProps) {
  const titles = passageTitles(test);
  const attempts = history?.attempts.length ?? 0;
  const best = history?.best ?? {};

  return (
    <Card as="li" padding="none" selected={suggested} className="flex flex-col overflow-hidden">
      <div className="flex items-start gap-4 p-5 sm:p-6">
        <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
          <span className="font-display text-[0.6875rem] font-bold uppercase leading-none tracking-wide opacity-80">Test</span>
          <span className="-mt-2 font-display text-2xl font-extrabold leading-none tabular">{test.number}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">Mock test {test.number}</h3>
            {resume ? <Badge tone="warn" dot>In progress</Badge> : suggested ? <Badge tone="brand">Up next</Badge> : null}
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted">{titles.length ? titles.join(' · ') : 'Four sections, 40 + 40 questions, two essays and an interview.'}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-faint">
            <History aria-hidden="true" className="size-3.5" />
            {attempts === 0 ? 'Not taken yet' : `Taken ${attempts === 1 ? 'once' : `${attempts} times`}`}
          </p>
        </div>
        {history?.bestOverall != null ? (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-xs font-semibold text-faint">Best</span>
            <BandBadge band={history.bestOverall} size="md" />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-4 border-y border-line bg-surface-2/60">
        {SECTION_ORDER.map((s) => {
          const Icon = SKILL_META[s].icon;
          const band = best[s];
          return (
            <SkillScope key={s} skill={s} className="flex flex-col items-center gap-1 px-1 py-3 text-center">
              <Icon aria-hidden="true" className="size-4 text-skill" />
              <span className="text-[0.75rem] font-semibold text-muted">{SECTION_LABEL[s]}</span>
              <span className={cx('font-display text-sm font-extrabold tabular', band ? 'text-ink' : 'text-faint')}>{band ? band.toFixed(1) : '–'}</span>
            </SkillScope>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 p-5 sm:p-6">
        {resume ? (
          <Button full icon={RotateCcw} to={runnerPath(test.id, resume.scope)}>
            Continue {resume.scope === 'full' ? 'the full test' : scopeLabel(resume.scope).toLowerCase()}
            {resume.where ? `: ${resume.where}` : ''}
          </Button>
        ) : (
          <Button full variant={suggested ? 'primary' : 'soft'} iconRight={ArrowRight} to={runnerPath(test.id, 'full')}>
            Take the full test
          </Button>
        )}
        <div>
          <p className="mb-2 text-xs font-semibold text-faint">Or one timed section</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2 2xl:grid-cols-4">
            {SECTION_ORDER.map((s) => {
              const Icon = SKILL_META[s].icon;
              return (
                <SkillScope key={s} skill={s}>
                  <Button variant="outline" size="sm" full icon={<Icon className="text-skill" />} to={runnerPath(test.id, s)} aria-label={`${SECTION_LABEL[s]} only, mock test ${test.number}`}>
                    {SECTION_LABEL[s]}
                  </Button>
                </SkillScope>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}

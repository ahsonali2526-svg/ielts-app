import { Clock } from 'lucide-react';
import { formatBand } from '@/lib/scoring';
import { BandBadge, Card, ProgressBar, SKILL_META, SkillScope } from '@/ui';
import { SECTION_LABEL } from '../logic/constants';
import { explainWriting, type SectionScore } from '../logic/score';

const minutes = (s: number) => `${Math.max(1, Math.round(s / 60))} min`;

function SectionCard({ score, general }: { score: SectionScore; general: boolean }) {
  const Icon = SKILL_META[score.section].icon;
  const noun = score.section === 'listening' ? 'Part' : general ? 'Section' : 'Passage';
  const writing = score.section === 'writing' && score.task1 !== undefined && score.task2 !== undefined ? explainWriting(score.task1, score.task2) : null;

  return (
    <SkillScope skill={score.section} as="li" className="h-full">
      <Card padding="lg" className="flex h-full flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-extrabold text-ink">{SECTION_LABEL[score.section]}</h3>
            <p className="inline-flex items-center gap-1 text-xs font-semibold text-faint">
              <Clock aria-hidden="true" className="size-3.5" />
              {score.seconds > 0 ? minutes(score.seconds) : 'Not timed'}
            </p>
          </div>
          {score.band !== null ? <BandBadge band={score.band} size="lg" /> : <span className="text-sm font-semibold text-faint">{score.status === 'skipped' ? 'Skipped' : 'Not marked'}</span>}
        </div>

        {score.correct !== undefined && score.total ? (
          <div className="flex flex-col gap-2">
            <p className="font-display text-2xl font-extrabold text-ink tabular">
              {score.correct}
              <span className="text-base text-muted"> / {score.total} right</span>
            </p>
            <ul className="flex flex-col gap-2">
              {(score.parts ?? []).map((p, i) => (
                <li key={p.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.75rem] items-center gap-2 text-sm">
                  <span className="text-muted">{noun} {i + 1}</span>
                  <ProgressBar value={p.correct} max={Math.max(1, p.total)} size="sm" aria-label={`${noun} ${i + 1}: ${p.correct} of ${p.total}`} />
                  <span className="text-right font-semibold text-ink tabular">{p.correct}/{p.total}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {score.section === 'writing' ? (
          <div className="flex flex-col gap-2 text-sm">
            <div className="grid grid-cols-2 gap-2">
              {(['Task 1', 'Task 2'] as const).map((label, i) => {
                const band = i === 0 ? score.task1 : score.task2;
                return (
                  <div key={label} className="rounded-2xl bg-surface-2 p-3">
                    <p className="text-muted">{label}</p>
                    <p className="font-display text-lg font-extrabold text-ink tabular">{band !== undefined ? formatBand(band) : '–'}</p>
                    <p className="text-xs text-faint tabular">{score.words?.[i] ?? 0} words</p>
                  </div>
                );
              })}
            </div>
            {writing ? <p className="text-muted">{writing.sentence}</p> : null}
          </div>
        ) : null}

        {score.section === 'speaking' ? (
          <p className="text-sm text-muted">{score.status === 'skipped' ? 'You skipped Speaking this time. Try the speaking simulator any day.' : 'From your own marking against the four speaking criteria.'}</p>
        ) : null}
      </Card>
    </SkillScope>
  );
}

export function SectionScores({ sections, general }: { sections: readonly SectionScore[]; general: boolean }) {
  return (
    <ul className={sections.length > 1 ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'}>
      {sections.map((s) => (
        <SectionCard key={s.section} score={s} general={general} />
      ))}
    </ul>
  );
}

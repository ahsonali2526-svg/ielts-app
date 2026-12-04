/**
 * SpeechReport: a friendly snapshot of one spoken answer from `analyseSpeech` (@/lib/speech): time against the
 * target, a pace dial with the comfortable zone, fillers, vocabulary variety, linking words, the transcript with
 * those marked, common grammar slips to say differently, and two to four tips. Without a transcript it shows the time (and pauses, when the recorder could
 * measure them) and lets the learner type what they said for the full picture.
 *
 *   <SpeechReport transcript={take.transcript} seconds={take.seconds} target={2} activity={take.activity} />
 *
 * Always labelled as practice indicators: none of this is an IELTS band score (docs/research/speaking.md 10.3).
 */
import { useMemo, useState } from 'react';
import { Activity, CircleCheck, Gauge, Info, Keyboard, MessageSquareText, PencilLine, Repeat2, SpellCheck } from 'lucide-react';
import { Badge, Button, Card, Textarea, cx } from '@/ui';
import { SentenceChecks, findLanguageErrors } from '@/engine/writing';
import { PACE, analyseSpeech, annotateTranscript, scoreTimings, type ActivityStats, type SpeakingPart } from '@/lib/speech';
import { PaceGauge } from './report/PaceGauge';
import { ActivityTile, FillerTile, LinkerTile, MarkedTranscript, Tile, TimeTile, TipList, VarietyTile } from './report/ReportParts';
import { paceZoneLabel } from './logic/timing';

export interface SpeechReportProps {
  /** What the learner said (from the live transcript, or typed). */
  transcript?: string | null;
  /** Length of the answer in seconds. */
  seconds: number;
  /** Speaking part whose timing target applies (1, 2 or 3). Without it, time is shown without a verdict. */
  target?: SpeakingPart;
  /** Pause statistics from the recorder (a take's `activity`). */
  activity?: ActivityStats | null;
  title?: string;
  /** Offer a box to type the answer when there is no transcript. Default true. */
  allowTyping?: boolean;
  className?: string;
}

export function SpeechReport({ transcript, seconds, target, activity = null, title = 'Your speaking snapshot', allowTyping = true, className }: SpeechReportProps) {
  const [typed, setTyped] = useState('');
  const [draft, setDraft] = useState('');
  const given = transcript?.trim() ?? '';
  const text = given || typed.trim();
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const analysis = useMemo(() => (text ? analyseSpeech(text, safeSeconds) : null), [text, safeSeconds]);
  const segments = useMemo(() => (text ? annotateTranscript(text) : []), [text]);
  const slips = useMemo(() => (text ? findLanguageErrors(text, { spoken: true }) : []), [text]);
  const timing = target ? scoreTimings(safeSeconds, target) : null;
  const showPace = analysis !== null && safeSeconds > 0 && analysis.reliable;
  const showVariety = analysis !== null && analysis.reliable;
  // Three tiles sit in a row on wide screens; two or four look better as pairs.
  const topTiles = 1 + Number(showPace) + Number(showVariety) + Number(analysis !== null && !analysis.reliable) + Number(activity !== null);

  return (
    <Card className={cx('flex flex-col gap-5', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-extrabold tracking-tight text-ink">{title}</h3>
          <p className="mt-0.5 text-sm text-muted">
            {analysis ? `${analysis.words} words${typed && !given ? ' from your typed answer' : ''}. ` : ''}Practice indicators to compare with your own past answers.
          </p>
          {typed && !given ? (
            // The typed draft is kept, so a typo is one tap away from being fixed.
            <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setTyped('')} className="mt-1 -ml-2.5">
              Edit my answer
            </Button>
          ) : null}
        </div>
        <Badge tone="info" icon={Info}>
          Not a band score
        </Badge>
      </header>

      <div className={cx('grid gap-4 sm:grid-cols-2', topTiles === 3 && 'lg:grid-cols-3')}>
        <TimeTile seconds={safeSeconds} timing={timing} />
        {showPace && analysis ? (
          <Tile
            title="Pace"
            icon={<Gauge aria-hidden="true" />}
            aside={
              <Badge size="sm" tone={analysis.paceVerdict === 'good' ? 'good' : 'warn'} icon={analysis.paceVerdict === 'good' ? CircleCheck : undefined}>
                {paceZoneLabel(analysis.paceZone)}
              </Badge>
            }
          >
            <PaceGauge wpm={analysis.wpm} className="mx-auto" />
            <p className="mt-1 text-center text-xs text-faint">
              Comfortable zone: {PACE.min} to {PACE.max} words a minute
            </p>
          </Tile>
        ) : null}
        {showVariety && analysis ? <VarietyTile analysis={analysis} /> : null}
        {analysis && !analysis.reliable ? (
          <Tile title="Say a little more" icon={<MessageSquareText aria-hidden="true" />}>
            <p className="text-sm leading-relaxed text-muted">Pace and vocabulary variety need at least 20 words and 10 seconds to be fair. Try a longer answer next time.</p>
          </Tile>
        ) : null}
        {activity ? <ActivityTile activity={activity} /> : null}
      </div>

      {analysis ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <FillerTile analysis={analysis} />
            <LinkerTile linkers={analysis.linkers} variety={analysis.linkerVariety} />
          </div>
          {analysis.topWords.length > 0 ? (
            <Tile title="Words you leaned on" icon={<Repeat2 aria-hidden="true" />}>
              <ul className="flex flex-wrap gap-1.5">
                {analysis.topWords.slice(0, 8).map((w) => (
                  <li key={w.word} className="tabular rounded-full bg-surface px-2.5 py-1 text-[0.8125rem] font-semibold text-ink shadow-card">
                    {w.word} <span className="text-muted">×{w.count}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-xs text-faint">Try a synonym or a paraphrase for these next time.</p>
            </Tile>
          ) : null}
          <Tile title="What you said" icon={<MessageSquareText aria-hidden="true" />}>
            <MarkedTranscript segments={segments} />
          </Tile>
          <Tile title="Things to say differently" icon={<SpellCheck aria-hidden="true" />}>
            <SentenceChecks errors={slips} mode="speech" />
            {given ? (
              <p className="mt-3 text-xs leading-relaxed text-faint">
                Your phone&rsquo;s transcription can mishear words, so a slip here may be the transcript&rsquo;s, not yours.
              </p>
            ) : null}
          </Tile>
          <TipList tips={analysis.tips} />
        </>
      ) : (
        <NoTranscript
          allowTyping={allowTyping}
          draft={draft}
          onDraft={setDraft}
          onAnalyse={() => setTyped(draft)}
          hasActivity={activity !== null}
        />
      )}
    </Card>
  );
}

interface NoTranscriptProps {
  allowTyping: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onAnalyse: () => void;
  hasActivity: boolean;
}

function NoTranscript({ allowTyping, draft, onDraft, onAnalyse, hasActivity }: NoTranscriptProps) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong p-4 sm:p-5">
      <p className="flex items-start gap-2.5 text-[0.9375rem] text-muted">
        <Activity aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-skill" />
        <span>
          {hasActivity ? 'Time and pauses come from the audio alone. ' : ''}
          Pace, fillers and linking words need a transcript. Chrome and Edge on a computer can make one while you record.
        </span>
      </p>
      {allowTyping ? (
        <div className="mt-4 flex flex-col gap-3">
          <Textarea
            label="Or type what you said"
            hint="Write it the way you said it, ums and all."
            rows={3}
            autoGrow
            maxRows={10}
            value={draft}
            onValueChange={onDraft}
          />
          <Button variant="soft" icon={Keyboard} onClick={onAnalyse} disabled={draft.trim().split(/\s+/).filter(Boolean).length < 3} className="self-start">
            Analyse my answer
          </Button>
        </div>
      ) : null}
    </div>
  );
}

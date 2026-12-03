/** The end card: stars, score, a few stats, what to look at again, and one big "Play again". */
import { motion } from 'motion/react';
import { ArrowLeft, Clock, Flame, RotateCcw, Star, Target, Trophy } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Mascot, Sparkles, XpGem } from '@/graphics/art';
import { formatDuration } from '@/lib/dates';
import { Badge, Button, Card, cx, useReducedMotion } from '@/ui';
import { verdict, type Stars } from '../logic/score';
import type { GameMeta } from '../meta';
import type { ReviewItem } from '../types';

export interface EndResult {
  score: number;
  stars: Stars;
  correct: number;
  total: number;
  seconds: number;
  bestCombo: number;
  /** Accuracy shown on the card (0..1): right answers over answers, or a game's own rating (Word Match rates flips). */
  accuracy: number;
  /** XP awarded (null when the round was practice and not recorded). */
  xp: number | null;
  /** Beat the previous best percentage. */
  newBest: boolean;
  review: ReviewItem[];
}

const MOODS = ['sad', 'happy', 'cheer', 'proud'] as const;

function StarRow({ stars }: { stars: Stars }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-end justify-center gap-2" role="img" aria-label={`${stars} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          initial={reduce ? false : { scale: 0, rotate: -40, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ delay: 0.25 + i * 0.22, type: 'spring', stiffness: 380, damping: 16 }}
          className={cx(i === 1 ? '-translate-y-2' : '', 'inline-grid')}
        >
          <Star
            aria-hidden="true"
            className={cx(i === 1 ? 'size-14' : 'size-11', i < stars ? 'fill-gold text-gold drop-shadow-sm' : 'fill-surface-3 text-line-strong')}
            strokeWidth={1.6}
          />
        </motion.span>
      ))}
    </div>
  );
}

function Mini({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-surface-2 px-2 py-3 text-center">
      <Icon className="size-4 text-skill" aria-hidden="true" />
      <span className="font-display text-lg font-extrabold tabular text-ink">{value}</span>
      <span className="text-xs font-medium text-muted">{label}</span>
    </div>
  );
}

export interface EndScreenProps {
  meta: GameMeta;
  result: EndResult;
  practice: boolean;
  onAgain: () => void;
  extra?: ReactNode;
}

export function EndScreen({ meta, result, practice, onAgain, extra }: EndScreenProps) {
  const again = useRef<HTMLElement>(null);
  useEffect(() => {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* old browsers: stay where we are */
    }
    again.current?.focus({ preventScroll: true });
  }, []);
  const mood = MOODS[result.stars] ?? 'happy';

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-6">
      <Card padding="lg" className="relative overflow-hidden text-center">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-linear-to-b from-skill-soft to-transparent" aria-hidden="true" />
        <div className="relative flex flex-col items-center gap-3">
          <div className="relative">
            <Mascot mood={mood} size={112} animated />
            {result.stars === 3 ? <Sparkles className="absolute -top-2 -right-6" size={36} /> : null}
          </div>
          <StarRow stars={result.stars} />
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink" tabIndex={-1}>
            {verdict(result.stars)}
          </h1>
          <p className="text-muted">
            {meta.title} · <span className="font-semibold text-ink tabular">{result.correct}</span> of{' '}
            <span className="tabular">{result.total}</span> right
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-baseline gap-1 rounded-full bg-linear-to-br from-skill-from to-skill-to px-4 py-1.5 font-display text-xl font-extrabold text-white shadow-glow">
              {result.score.toLocaleString('en-GB')} <span className="text-sm font-bold opacity-90">points</span>
            </span>
            {result.newBest ? <Badge tone="gold" variant="solid" icon={Trophy}>New best</Badge> : null}
          </div>
          {result.xp !== null ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <XpGem size={18} /> +{result.xp} XP
            </span>
          ) : (
            <Badge tone="info">{practice ? 'Practice round: today’s score is already saved' : 'Nothing answered, so this round was not saved'}</Badge>
          )}
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2">
          <Mini icon={Target} label="Accuracy" value={`${Math.round(result.accuracy * 100)}%`} />
          <Mini icon={Flame} label="Best combo" value={result.bestCombo} />
          <Mini icon={Clock} label="Time" value={formatDuration(Math.max(1, Math.round(result.seconds)))} />
        </div>
      </Card>

      {/* "Play again" comes first for focus and on phones; on wider screens it sits on the right. */}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button ref={again} size="lg" full icon={RotateCcw} onClick={onAgain} variant="skill" className="sm:col-start-2 sm:row-start-1">
          Play again
        </Button>
        <Button size="lg" full variant="outline" icon={ArrowLeft} to="/games" className="sm:col-start-1 sm:row-start-1">
          All games
        </Button>
      </div>

      {extra}

      {result.review.length ? (
        <Card padding="md">
          <h2 className="mb-3 font-display text-lg font-extrabold text-ink">Worth another look</h2>
          <ul className="flex flex-col divide-y divide-line">
            {result.review.slice(0, 8).map((r, i) => (
              <li key={`${r.id}-${i}`} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <p className="text-sm text-muted">{r.prompt}</p>
                <p className="font-semibold text-good-ink">{r.answer}</p>
                {r.given ? <p className="text-sm text-bad-ink line-through decoration-2">{r.given}</p> : null}
                {r.why ? <p className="line-clamp-3 text-sm text-muted">{r.why}</p> : null}
              </li>
            ))}
          </ul>
          {result.review.length > 8 ? <p className="mt-3 text-sm text-muted">Plus {result.review.length - 8} more in your Progress page.</p> : null}
        </Card>
      ) : null}

    </div>
  );
}

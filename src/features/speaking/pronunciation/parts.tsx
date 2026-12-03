/**
 * Small pieces shared by the pronunciation lab tabs: the live score chip, the end-of-round card and the "needs
 * read aloud" notice for the listening games.
 */
import { RotateCcw, Trophy, VolumeX } from 'lucide-react';
import { Mascot, Sparkles } from '@/graphics/art';
import { Badge, Button, Card, ProgressRing } from '@/ui';
import { scorePct, scoreVerdict } from '../logic/pronunciation';

export function ScoreChip({ correct, answered }: { correct: number; answered: number }) {
  return (
    <Badge tone={answered === 0 ? 'neutral' : correct === answered ? 'good' : 'skill'} icon={Trophy}>
      <span className="tabular">
        {correct} / {answered}
      </span>
    </Badge>
  );
}

export function GameEnd({ correct, total, onAgain, children }: { correct: number; total: number; onAgain: () => void; children?: React.ReactNode }) {
  const pct = scorePct(correct, total);
  const great = pct >= 80;
  return (
    <Card className="relative flex flex-col items-center gap-4 overflow-hidden py-8 text-center animate-pop">
      {great ? <Sparkles size={44} className="absolute top-4 right-6 text-gold" /> : null}
      <Mascot mood={great ? 'cheer' : pct >= 50 ? 'happy' : 'think'} size={110} animated />
      <ProgressRing value={pct} size={120} label="Your score" tone={great ? 'good' : 'skill'}>
        <span className="font-display text-3xl font-extrabold tabular text-ink">{pct}%</span>
      </ProgressRing>
      <div>
        <p className="font-display text-2xl font-extrabold tracking-tight text-ink">{scoreVerdict(correct, total)}</p>
        <p className="mt-1 text-[0.9375rem] text-muted">
          {correct} out of {total} right. {great ? 'Your ear is sharp.' : 'Listen again to the ones you missed, then have another go.'}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" icon={RotateCcw} onClick={onAgain}>
          Play again
        </Button>
        {children}
      </div>
    </Card>
  );
}

export function NeedsVoice({ what }: { what: string }) {
  return (
    <Card tone="soft" className="flex items-start gap-3">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-muted shadow-card">
        <VolumeX className="size-5" />
      </span>
      <div className="min-w-0 text-[0.9375rem]">
        <p className="font-display font-extrabold text-ink">This game needs a voice</p>
        <p className="mt-0.5 text-muted">
          This browser cannot speak, so {what} cannot be played here. Try Chrome, Edge or Safari, or say the listen-and-repeat pairs with a friend.
        </p>
      </div>
    </Card>
  );
}

import type { ReactNode } from 'react';
import { ArrowRight, Award, Mountain, Target } from 'lucide-react';
import { BadgeArt, LevelEmblem, Mascot, Sparkles } from '@/graphics/art';
import { LEVELS } from '@/lib/gamification';
import { useStreak, type CelebrationEvent } from '@/store';
import { Badge, Button, Modal } from '@/ui';
import { formatCount } from '../contentStats';

const TIERS = new Set(['bronze', 'silver', 'gold', 'diamond']);
type Tier = 'bronze' | 'silver' | 'gold' | 'diamond';
const tierOf = (value: unknown): Tier => (typeof value === 'string' && TIERS.has(value) ? (value as Tier) : 'bronze');
const text = (value: unknown, fallback = ''): string => (typeof value === 'string' && value ? value : fallback);
const num = (value: unknown, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/** Art on a soft radial glow, with a sparkle cluster. */
function Hero({ glow, children }: { glow: 'gold' | 'brand'; children: ReactNode }) {
  return (
    <div className="relative mx-auto grid size-44 place-items-center">
      <span
        aria-hidden="true"
        className={
          glow === 'gold'
            ? 'absolute inset-0 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--gold)_42%,transparent)_0%,transparent_68%)]'
            : 'absolute inset-0 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--brand)_34%,transparent)_0%,transparent_68%)]'
        }
      />
      <Sparkles size={40} className="absolute right-1 top-2" />
      <Sparkles size={26} className="absolute bottom-5 left-2 rotate-12" />
      <div className="relative animate-pop">{children}</div>
    </div>
  );
}

function Body({ eyebrow, title, subtitle, children }: { eyebrow: ReactNode; title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mt-1 flex flex-col items-center text-center">
      {eyebrow}
      <h2 className="mt-3 text-balance font-display text-3xl font-extrabold tracking-tight text-ink">{title}</h2>
      {subtitle ? <p className="mt-1 font-display text-lg font-bold text-brand-ink">{subtitle}</p> : null}
      {children ? <div className="mt-2 max-w-xs text-pretty text-[0.9375rem] leading-relaxed text-muted">{children}</div> : null}
    </div>
  );
}

function GoalStreakLine() {
  const streak = useStreak();
  if (streak.count <= 0) return null;
  return <p className="mt-1">Your streak is {streak.count} {streak.count === 1 ? 'day' : 'days'} strong.</p>;
}

export interface CelebrationModalProps {
  /** The event to show, or `null` (the modal animates out). */
  event: CelebrationEvent | null;
  /** The last event shown, kept on screen while the modal animates out. */
  shown: CelebrationEvent | null;
  /** Modals that were dropped because too many arrived at once. */
  overflow: number;
  onClose: () => void;
}

/** Level up, badge unlocked and daily goal: one calm, dismissible card at a time. */
export function CelebrationModal({ event, shown, overflow, onClose }: CelebrationModalProps) {
  const e = event ?? shown;
  const extra = overflow > 0 ? <p className="mt-2 text-sm font-semibold text-muted">Plus {overflow} more on your Progress page.</p> : null;

  let label = 'Celebration';
  let content: ReactNode = null;
  let footer: ReactNode = (
    <Button data-autofocus onClick={onClose} iconRight={ArrowRight}>
      Keep going
    </Button>
  );

  if (e?.type === 'level') {
    const level = Math.max(1, Math.floor(num(e.level, 1)));
    const info = LEVELS[level - 1];
    const next = LEVELS[level];
    label = `Level up: level ${level}`;
    content = (
      <>
        <Hero glow="brand">
          <LevelEmblem level={level} size={132} />
        </Hero>
        <Body
          eyebrow={
            <Badge tone="brand" icon={Mountain}>
              Level up
            </Badge>
          }
          title={`Level ${level}`}
          subtitle={text(e.levelTitle, info?.title ?? '')}
        >
          {info ? <p>You have climbed to {formatCount(info.altitude)} m.</p> : null}
          <p>{next ? `Next stop: ${next.title} at ${formatCount(next.xp)} XP.` : 'You have reached the top. Welcome to Cloud Nine.'}</p>
          {extra}
        </Body>
      </>
    );
    footer = (
      <Button data-autofocus onClick={onClose} iconRight={ArrowRight}>
        Keep climbing
      </Button>
    );
  } else if (e?.type === 'badge') {
    const tier = tierOf(e.tier);
    label = `Badge unlocked: ${text(e.title, 'new badge')}`;
    content = (
      <>
        <Hero glow="gold">
          <BadgeArt glyph={text(e.glyph, 'star')} tier={tier} size={132} />
        </Hero>
        <Body
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <Badge tone="gold" icon={Award}>
                Badge unlocked
              </Badge>
              <Badge tone="neutral">{tier.charAt(0).toUpperCase() + tier.slice(1)}</Badge>
            </span>
          }
          title={text(e.title, 'New badge')}
        >
          {text(e.message) ? <p>{text(e.message)}</p> : null}
          {extra}
        </Body>
      </>
    );
    footer = (
      <>
        <Button variant="outline" to="/progress" onClick={onClose}>
          See all badges
        </Button>
        <Button data-autofocus onClick={onClose}>
          Brilliant
        </Button>
      </>
    );
  } else if (e?.type === 'goal') {
    label = 'Daily goal reached';
    content = (
      <>
        <div className="relative mx-auto grid size-44 place-items-center">
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--good)_34%,transparent)_0%,transparent_68%)]" />
          {/* Positioned, so it paints above the (absolutely positioned) glow instead of under it. */}
          <div className="relative">
            <Mascot mood="cheer" size={150} animated label="Nimbus is cheering for you" />
          </div>
        </div>
        <Body
          eyebrow={
            <Badge tone="good" icon={Target}>
              Daily goal
            </Badge>
          }
          title={text(e.title, 'Daily goal reached')}
        >
          <p>{text(e.message, `${num(e.minutes, 10)} minutes of practice today.`)} Nimbus is proud of you.</p>
          <GoalStreakLine />
          {extra}
        </Body>
      </>
    );
    footer = (
      <Button data-autofocus onClick={onClose} iconRight={ArrowRight}>
        Keep going
      </Button>
    );
  }

  return (
    <Modal open={event !== null} onClose={onClose} aria-label={label} size="sm" skill="brand" footer={footer}>
      <div className="pb-2">{content}</div>
    </Modal>
  );
}

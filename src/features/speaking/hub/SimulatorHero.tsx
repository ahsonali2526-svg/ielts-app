/**
 * The hub's hero: the full speaking test simulator, with the three parts at a glance and the last result.
 */
import { ArrowRight, Clock3, MessagesSquare, Mic, Presentation } from 'lucide-react';
import { Mascot, Sparkles } from '@/graphics/art';
import { formatRelative } from '@/lib/dates';
import { useProgress } from '@/store';
import { Button, Card, formatBand } from '@/ui';

const PARTS = [
  { n: 1, name: 'Interview', time: '4-5 min', icon: MessagesSquare },
  { n: 2, name: 'Long turn', time: '3-4 min', icon: Presentation },
  { n: 3, name: 'Discussion', time: '4-5 min', icon: Mic },
] as const;

export function SimulatorHero({ available }: { available: boolean }) {
  const last = useProgress((s) => s.attempts.find((a) => a.kind === 'speaking' && a.refId === 'simulator'));
  return (
    <Card tone="gradient" padding="none" className="relative overflow-hidden p-6 sm:p-8">
      <span aria-hidden="true" className="absolute -top-24 -right-16 size-72 rounded-full bg-white/10" />
      <span aria-hidden="true" className="absolute -bottom-28 left-1/3 size-64 rounded-full bg-white/5" />
      <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <p className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/18 px-3 text-[0.8125rem] font-bold text-white">
            <Clock3 aria-hidden="true" className="size-3.5" />
            Full mock interview · about 12 minutes
          </p>
          <h2 className="mt-3 font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-white sm:text-4xl">Speaking test simulator</h2>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            Nimbus plays the examiner and asks every question out loud, the way it happens on test day. No microphone? Practise aloud and time yourself.
          </p>
          <ol className="mt-5 grid gap-2 sm:grid-cols-3">
            {PARTS.map((p) => (
              <li key={p.n} className="flex items-center gap-3 rounded-2xl bg-white/14 px-3.5 py-2.5 ring-1 ring-white/20">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface font-display text-sm font-extrabold text-skill-ink">{p.n}</span>
                <span className="min-w-0 leading-tight">
                  <span className="block font-display text-[0.9375rem] font-bold text-white">{p.name}</span>
                  <span className="text-[0.8125rem] font-medium text-white/85">{p.time}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button
              to="/speaking/simulator"
              size="lg"
              variant="soft"
              iconRight={ArrowRight}
              disabled={!available}
              className="bg-surface text-skill-ink shadow-raised hover:bg-surface"
            >
              Start the simulator
            </Button>
            {last ? (
              <p className="text-sm font-semibold text-white/90">
                Last test {formatRelative(last.at)}
                {typeof last.band === 'number' ? `: Band ${formatBand(last.band)} (your own estimate)` : ''}
              </p>
            ) : (
              <p className="text-sm font-semibold text-white/90">Your first test is a great way to find your level.</p>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="relative mx-auto hidden w-48 md:block lg:w-56">
          <Sparkles size={40} color="#fff" className="absolute -top-2 left-0" />
          <Mascot mood="speak" size={224} animated className="h-auto w-full" />
        </div>
      </div>
    </Card>
  );
}

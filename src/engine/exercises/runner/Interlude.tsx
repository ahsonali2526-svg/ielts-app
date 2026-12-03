/** Short in-between screens: the review round intro and "out of hearts" (which never blocks practice). */
import { Heart, RotateCcw } from 'lucide-react';
import { Button } from '@/ui';
import { Mascot } from '@/graphics/art';

export function ReviewIntro({ count, onStart }: { count: number; onStart: () => void }) {
  return (
    <section aria-labelledby="c9-review-title" className="animate-rise mx-auto flex max-w-md flex-col items-center gap-5 py-10 text-center">
      <Mascot mood="wink" size={132} animated />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold uppercase tracking-wide text-skill-ink">Review round</p>
        <h2 id="c9-review-title" className="font-display text-3xl font-extrabold tracking-tight text-ink">
          {count === 1 ? 'One more go' : `${count} more goes`}
        </h2>
        <p className="text-base leading-relaxed text-muted">
          {count === 1 ? "Let's have another try at the one you missed." : `Let's have another try at the ${count} you missed.`} Your score stays the same, but this is where it sticks.
        </p>
      </div>
      <Button size="lg" icon={RotateCcw} onClick={onStart} data-autofocus="" autoFocus className="min-w-48">
        Let&apos;s go
      </Button>
    </section>
  );
}

export function OutOfHearts({ onRefill, onFinish }: { onRefill: () => void; onFinish: () => void }) {
  return (
    <section aria-labelledby="c9-hearts-title" className="animate-rise mx-auto flex max-w-md flex-col items-center gap-5 py-10 text-center">
      <Mascot mood="think" size={132} animated />
      <div className="flex flex-col gap-2">
        <h2 id="c9-hearts-title" className="font-display text-3xl font-extrabold tracking-tight text-ink">
          Out of hearts
        </h2>
        <p className="text-base leading-relaxed text-muted">Mistakes are part of learning, so practice never stops here. Refill your hearts and keep going?</p>
      </div>
      <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row">
        <Button variant="outline" size="lg" onClick={onFinish}>
          Finish here
        </Button>
        <Button size="lg" icon={Heart} onClick={onRefill} autoFocus className="min-w-48">
          Refill and keep going
        </Button>
      </div>
    </section>
  );
}

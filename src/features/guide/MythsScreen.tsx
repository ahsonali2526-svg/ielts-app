import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, Check, RotateCcw, Sparkles as SparklesIcon, Wand2 } from 'lucide-react';
import { loadMyths, manifest, useContent, type MythItem } from '@/content';
import { EmptyArt, Mascot, Sparkles } from '@/graphics/art';
import { haptic, play } from '@/lib/sound';
import { safeStorage } from '@/lib/storage';
import { Badge, Button, Card, EmptyState, ErrorState, FilterChips, Page, PageHeader, ProgressBar, Skeleton, askConfirm, cx, toast, useReducedMotion } from '@/ui';
import { MYTHS_REF_ID, MYTH_CATEGORIES, bustedCount, categoryCounts, categoryLabel, flattenPacks, groupByCategory, paragraphsOf, parseIdList } from './logic';
import { FactsNote } from './parts';
import { recordGuideOnce } from './record';

const ALL = 'all';
/** Busted myth ids, kept in this browser only (a per-viewer convenience; never XP). */
const BUSTED_KEY = 'c9.guide.mythsBusted';

/** `/guide/myths`: flip cards with the myth on the front and the truth on the back. `?cat=` filters. */
export function MythsScreen() {
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (manifest.myths.length > 0 ? loadMyths() : Promise.resolve([])), [attempt]);
  const items = useMemo(() => flattenPacks(data), [data]);
  const total = manifest.myths.reduce((n, p) => n + p.count, 0);

  return (
    <Page skill="guide" title="Myths vs facts">
      <PageHeader
        back="/guide"
        backLabel="Guide"
        eyebrow="Guide"
        eyebrowIcon={Wand2}
        title="Myths vs facts"
        subtitle={`${total > 0 ? `${total} things` : 'Things'} people believe about IELTS. Read the myth, decide if you believed it, then flip the card to see the truth.`}
        art={<Mascot mood="wink" size={176} className="h-auto w-full" />}
      />
      {loading ? (
        <MythsSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} back="/guide" backLabel="Back to the guide" />
      ) : items.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={160} />}
          title="No myths to bust yet"
          body="Nimbus is still collecting them. The guide articles and answers are ready for you."
          action={<Button to="/guide/faq" iconRight={ArrowRight}>Open the questions</Button>}
        />
      ) : (
        <MythsBody items={items} />
      )}
    </Page>
  );
}

function MythsBody({ items }: { items: MythItem[] }) {
  const [params, setParams] = useSearchParams();
  const groups = useMemo(() => groupByCategory(items, MYTH_CATEGORIES), [items]);
  const counts = useMemo(() => categoryCounts(items), [items]);
  const catParam = params.get('cat');
  const category = catParam && groups.some((g) => g.id === catParam) ? catParam : ALL;
  const shown = useMemo(() => (category === ALL ? items : items.filter((m) => m.category === category)), [items, category]);

  const [busted, setBusted] = useState<string[]>(() => {
    const raw = safeStorage.getItem(BUSTED_KEY);
    return parseIdList(typeof raw === 'string' ? raw : null);
  });
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(() => new Set());
  const [fresh, setFresh] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const startedAt = useRef(Date.now());
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  // Live copies of the state, so a flip fired from a timer never acts on a stale render.
  const bustedLive = useRef(busted);
  const flippedLive = useRef(flipped);
  const pending = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (pending.current !== null) window.clearTimeout(pending.current);
    },
    [],
  );

  const bustedSet = useMemo(() => new Set(busted), [busted]);
  const done = bustedCount(items, busted);
  const doneHere = bustedCount(shown, busted);
  const allDone = done === items.length;
  const nextUp = shown.find((m) => !bustedSet.has(m.id));

  const save = (ids: string[]) => {
    bustedLive.current = ids;
    setBusted(ids);
    safeStorage.setItem(BUSTED_KEY, JSON.stringify(ids));
  };

  const flip = (id: string) => {
    const opening = !flippedLive.current.has(id);
    const next = new Set(flippedLive.current);
    if (opening) next.add(id);
    else next.delete(id);
    flippedLive.current = next;
    setFlipped(next);
    play('flip');
    haptic('tap');
    if (!opening || bustedLive.current.includes(id)) return;
    const ids = [...bustedLive.current, id];
    save(ids);
    setFresh(id);
    if (bustedCount(items, ids) === items.length) {
      const secs = Math.round((Date.now() - startedAt.current) / 1000);
      if (recordGuideOnce(MYTHS_REF_ID, 'Myths vs facts', Math.min(secs, 1800), 'myths')) {
        play('complete');
        haptic('success');
        toast.success('Every myth busted!', { description: 'You now know the truth behind all of them. Nice work.' });
      }
    }
  };

  const bustNext = () => {
    // One at a time: a second tap while the page scrolls must not flip the same card back.
    if (!nextUp || pending.current !== null) return;
    const id = nextUp.id;
    try {
      cardRefs.current.get(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    } catch {
      /* scrolling is a nicety */
    }
    pending.current = window.setTimeout(
      () => {
        pending.current = null;
        if (!flippedLive.current.has(id)) flip(id);
        cardRefs.current.get(id)?.focus({ preventScroll: true });
      },
      reduce ? 0 : 350,
    );
  };

  const reset = async () => {
    const ok = await askConfirm({
      title: 'Start busting again?',
      message: 'Your busted cards will be flipped back to the myth side. Your XP stays.',
      confirmLabel: 'Start again',
      icon: RotateCcw,
    });
    if (!ok) return;
    if (pending.current !== null) window.clearTimeout(pending.current);
    pending.current = null;
    save([]);
    flippedLive.current = new Set();
    setFlipped(flippedLive.current);
    setFresh(null);
  };

  return (
    <>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span aria-hidden="true" className={cx('relative grid size-14 shrink-0 place-items-center rounded-2xl', allDone ? 'bg-good-soft text-good-ink' : 'bg-skill-soft text-skill-ink')}>
              {allDone ? <Check className="size-7" strokeWidth={3} /> : <SparklesIcon className="size-7" />}
              {allDone ? <Sparkles size={28} className="absolute -top-2 -right-2" /> : null}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-snug font-extrabold tracking-tight text-ink">
                {allDone ? 'All myths busted. You know the truth!' : done === 0 ? 'How many have you believed?' : `${done} of ${items.length} myths busted`}
              </p>
              <ProgressBar className="mt-2" value={done} max={items.length} tone={allDone ? 'good' : 'skill'} size="sm" aria-label="Myths busted" />
              <p className="mt-1.5 text-[0.8125rem] font-semibold text-muted">
                {allDone ? 'Flip any card to read a truth again.' : `${items.length - done} still to bust · tap a card to flip it`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {nextUp ? (
              <Button icon={Wand2} onClick={bustNext} className="max-sm:flex-1">
                {done === 0 ? 'Bust the first myth' : 'Bust the next myth'}
              </Button>
            ) : null}
            {done > 0 ? (
              <Button variant="ghost" icon={RotateCcw} onClick={() => void reset()} aria-label="Start again">
                <span className="max-sm:sr-only">Start again</span>
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <FilterChips<string>
        className="mt-6"
        bleed
        label="Choose a topic"
        options={[{ value: ALL, label: 'All', count: items.length }, ...groups.map((g) => ({ value: g.id, label: g.label, count: counts[g.id] ?? 0 }))]}
        value={category}
        onChange={(value) => {
          const next = new URLSearchParams(params);
          if (value === ALL) next.delete('cat');
          else next.set('cat', value);
          setParams(next, { replace: true });
        }}
      />

      {category !== ALL ? (
        <p className="mt-4 text-[0.9375rem] font-semibold text-muted" aria-live="polite">
          {doneHere === shown.length ? `All ${shown.length} busted in ${categoryLabel(category, MYTH_CATEGORIES)}.` : `${doneHere} of ${shown.length} busted in ${categoryLabel(category, MYTH_CATEGORIES)}.`}
        </p>
      ) : null}

      <ul className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {shown.map((m) => (
          <li key={m.id} className="flex">
            <MythCard
              myth={m}
              flipped={flipped.has(m.id)}
              busted={bustedSet.has(m.id)}
              fresh={fresh === m.id}
              onFlip={() => flip(m.id)}
              buttonRef={(el) => {
                if (el) cardRefs.current.set(m.id, el);
                else cardRefs.current.delete(m.id);
              }}
            />
          </li>
        ))}
      </ul>

      {allDone ? (
        <Card tone="skill" padding="none" className="mt-8 flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
          <Mascot mood="cheer" size={96} animated />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-extrabold tracking-tight text-ink">Myth buster!</p>
            <p className="mt-1 text-[0.9375rem] text-muted">You can spot exam folklore a mile away. The answers page clears up the rest.</p>
          </div>
          <Button to="/guide/faq" variant="soft" iconRight={ArrowRight}>Read the answers</Button>
        </Card>
      ) : null}

      <FactsNote className="mt-10 max-w-2xl" />
    </>
  );
}

interface MythCardProps {
  myth: MythItem;
  flipped: boolean;
  busted: boolean;
  /** Busted a moment ago: play the stamp animation. */
  fresh: boolean;
  onFlip: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}

const FACE = 'relative col-start-1 row-start-1 flex min-h-[15rem] w-full flex-col rounded-3xl border p-5 text-left [-webkit-backface-visibility:hidden] [backface-visibility:hidden] sm:p-6';

/** One flip card. Both faces share a grid cell, so the card is as tall as its longer side and never jumps. */
function MythCard({ myth, flipped, busted, fresh, onFlip, buttonRef }: MythCardProps) {
  const reduce = useReducedMotion();
  const label = categoryLabel(myth.category, MYTH_CATEGORIES);
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onFlip}
      aria-label={flipped ? `Truth: ${myth.truth}. Tap to see the myth again.` : `Myth: ${myth.myth}. Tap to see the truth.`}
      className="group w-full rounded-3xl [perspective:1400px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-skill/35"
    >
      <motion.span
        aria-hidden="true"
        className="grid h-full [transform-style:preserve-3d]"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26 }}
      >
        {/* Front: the myth */}
        <span className={cx(FACE, 'border-line/70 bg-surface shadow-card transition-[box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-raised')}>
          <span className="flex items-center gap-2">
            <Badge tone="bad" size="sm">Myth</Badge>
            <span className="text-[0.8125rem] font-semibold text-muted">{label}</span>
            {busted ? (
              <span className="ml-auto inline-flex items-center gap-1 text-[0.8125rem] font-bold text-good-ink">
                <Check className="size-3.5" strokeWidth={3} />
                Busted
              </span>
            ) : null}
          </span>
          <span className="mt-3 block font-display text-5xl leading-none font-extrabold text-bad/40">“</span>
          <span className="-mt-3 block font-display text-lg leading-snug font-bold text-ink sm:text-xl">{myth.myth}</span>
          <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-display text-sm font-bold text-skill-ink">
            <Wand2 className="size-4 transition-transform duration-300 group-hover:-rotate-12" />
            {busted ? 'See the truth again' : 'Flip to bust it'}
          </span>
        </span>

        {/* Back: the truth */}
        <span className={cx(FACE, 'border-good/30 bg-good-soft shadow-raised [transform:rotateY(180deg)]')}>
          <span className="flex items-center gap-2">
            <Badge tone="good" variant="solid" size="sm" icon={Check}>Truth</Badge>
            <span className="text-[0.8125rem] font-semibold text-good-ink/80">{label}</span>
          </span>
          <span className="mt-4 space-y-2.5 text-[0.9375rem] leading-relaxed text-ink">
            {paragraphsOf(myth.truth).map((p, i) => (
              <span key={i} className="block">{p}</span>
            ))}
          </span>
          <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-display text-sm font-bold text-good-ink">
            <RotateCcw className="size-4" />
            Back to the myth
          </span>
          {flipped ? <BustedStamp animate={fresh && !reduce} /> : null}
        </span>
      </motion.span>
    </button>
  );
}

/** The "Busted" stamp that thumps onto a freshly flipped card. */
function BustedStamp({ animate }: { animate: boolean }) {
  return (
    <motion.span
      className="pointer-events-none absolute top-4 right-4 inline-flex items-center gap-1 rounded-lg border-2 border-good px-2 py-0.5 font-display text-sm font-extrabold tracking-widest text-good-ink uppercase"
      initial={animate ? { scale: 2.4, opacity: 0, rotate: -24 } : false}
      animate={{ scale: 1, opacity: 1, rotate: -10 }}
      transition={{ delay: animate ? 0.35 : 0, type: 'spring', stiffness: 420, damping: 18 }}
    >
      Busted
      {animate ? <Sparkles size={22} className="absolute -top-3 -right-3" /> : null}
    </motion.span>
  );
}

function MythsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the myths">
      <Skeleton className="h-28 w-full rounded-3xl" />
      <div className="mt-6 flex gap-2 overflow-hidden">
        {[72, 96, 88, 110, 92].map((w) => (
          <Skeleton key={w} className="h-10 shrink-0 rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-60 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

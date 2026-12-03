/**
 * TranscriptView: a listening script as chat-like rows (avatar, name and role, speech bubble), with the turn that
 * is playing lit up, an evidence quote highlighted, and an optional "Play from here" on every turn.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AudioLines, Play } from 'lucide-react';
import { EmptyState, Tooltip, cx, useReducedMotion } from '@/ui';
import { locateQuote } from './logic/quote';
import { NARRATOR_STYLE, speakerStyles, styleFor, type ScriptSpeaker } from './logic/speakers';
import { SpeakerAvatar, SpeakerChip } from './parts/SpeakerAvatar';

export interface TranscriptTurn {
  speaker: string;
  text: string;
}

export interface TranscriptViewProps {
  speakers: readonly ScriptSpeaker[];
  script: readonly TranscriptTurn[];
  /** The narrator's introduction, shown as the first row. */
  scenario?: string | null;
  /** Turn at the playhead (-1 = the introduction), marked "Now". Followed inside a scrolling container. */
  activeTurn?: number | null;
  /** Evidence to highlight (a question's `evidence`); scrolled into view when it changes. */
  highlightQuote?: string | null;
  /** Adds a "Play from here" button to every turn. */
  onPlayFrom?: (index: number) => void;
  /** Hide the speaker legend above the rows. */
  hideLegend?: boolean;
  className?: string;
}

export function TranscriptView({ speakers, script, scenario, activeTurn = null, highlightQuote, onPlayFrom, hideLegend = false, className }: TranscriptViewProps) {
  const styles = useMemo(() => speakerStyles(speakers), [speakers]);
  const quote = useMemo(() => locateQuote(script, highlightQuote), [script, highlightQuote]);
  const listRef = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();

  // Follow the playing turn, but only inside a scrolling panel: never jump the whole page under the learner.
  useEffect(() => {
    if (activeTurn === null || activeTurn === undefined) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-turn="${activeTurn}"]`);
    const box = row ? scrollParent(row) : null;
    if (!row || !box) return;
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const target = top - box.clientHeight / 3;
    try {
      box.scrollTo({ top: Math.max(0, target), behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      box.scrollTop = Math.max(0, target);
    }
  }, [activeTurn, reduce]);

  // A new evidence quote is a deliberate request ("Show me where"): bring it into view, page scroll included.
  useEffect(() => {
    if (!quote) return;
    const mark = listRef.current?.querySelector<HTMLElement>('mark[data-evidence]');
    try {
      mark?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      /* old engines without scrollIntoView options */
    }
  }, [quote, reduce]);

  if (script.length === 0) {
    return <EmptyState compact title="No transcript yet" body="This recording does not have a transcript." className={className} />;
  }

  const intro = scenario?.trim();
  return (
    <section aria-label="Transcript" className={cx('min-w-0', className)}>
      {!hideLegend && speakers.length > 0 ? (
        <ul aria-label="Speakers" className="mb-2 flex flex-wrap gap-2">
          {speakers.map((s) => {
            const style = styleFor(styles, s.id);
            return (
              <li key={s.id} className="min-w-0">
                <SpeakerChip speaker={style} size="sm" active={activeTurn !== null && script[activeTurn]?.speaker === s.id} />
              </li>
            );
          })}
        </ul>
      ) : null}
      <ol ref={listRef} className="flex flex-col">
        {intro ? (
          <Row
            index={-1}
            first
            avatar={<SpeakerAvatar speaker={NARRATOR_STYLE} size={36} />}
            name="Introduction"
            role={null}
            active={activeTurn === -1}
            onPlayFrom={onPlayFrom}
            bubbleClass="border border-dashed border-line-strong bg-transparent italic text-muted"
          >
            {intro}
          </Row>
        ) : null}
        {script.map((turn, index) => {
          const style = styleFor(styles, turn.speaker);
          const first = index === 0 || script[index - 1]?.speaker !== turn.speaker;
          const span = quote && quote.turn === index ? quote : null;
          return (
            <Row
              key={index}
              index={index}
              first={first}
              scope={style.scope}
              avatar={first ? <SpeakerAvatar speaker={style} size={36} active={activeTurn === index} /> : null}
              name={first ? style.name : null}
              role={first ? style.role : null}
              who={style.name}
              active={activeTurn === index}
              onPlayFrom={onPlayFrom}
            >
              {span ? (
                <>
                  {turn.text.slice(0, span.start)}
                  <mark data-evidence="" className="rounded-md bg-warn-soft px-0.5 font-semibold text-ink ring-1 ring-warn/50 box-decoration-clone">
                    <span className="sr-only">Evidence: </span>
                    {turn.text.slice(span.start, span.end)}
                  </mark>
                  {turn.text.slice(span.end)}
                </>
              ) : (
                turn.text
              )}
            </Row>
          );
        })}
      </ol>
    </section>
  );
}

interface RowProps {
  index: number;
  first: boolean;
  /** Speaker name for the "Play from here" label (grouped rows hide the visible name). */
  who?: string;
  scope?: string;
  avatar: ReactNode;
  name: string | null;
  role: string | null;
  active: boolean;
  onPlayFrom?: (index: number) => void;
  bubbleClass?: string;
  children: ReactNode;
}

function Row({ index, first, who, scope, avatar, name, role, active, onPlayFrom, bubbleClass, children }: RowProps) {
  // Distinct names, so a screen reader's list of buttons reads "Play from turn 3, Amara", not 36 identical entries.
  const playLabel = index === -1 ? 'Play from the introduction' : `Play from turn ${index + 1}${who ? `, ${who}` : ''}`;
  return (
    <li data-turn={index} aria-current={active ? 'true' : undefined} className={cx(scope, 'grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3', first ? 'pt-4 first:pt-1' : 'pt-1.5')}>
      <div className="pt-0.5">{avatar}</div>
      <div className="min-w-0">
        {name ? (
          <p className="mb-1 flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-display text-[0.9375rem] font-bold text-ink">{name}</span>
            {role ? <span className="min-w-0 text-sm text-muted">{role}</span> : null}
          </p>
        ) : null}
        <p
          className={cx(
            'rounded-2xl px-4 py-2.5 text-[0.975rem] leading-relaxed text-ink transition-[background-color,box-shadow] duration-200',
            first && 'rounded-tl-md',
            bubbleClass ?? 'bg-surface-2',
            active && 'bg-skill-soft shadow-card ring-2 ring-skill/45',
          )}
        >
          {active ? (
            <span className="float-right ml-2 inline-flex items-center gap-1 pt-0.5 text-xs font-bold text-skill-ink not-italic">
              <AudioLines aria-hidden="true" className="size-3.5" />
              <span className="sr-only sm:not-sr-only">Now</span>
            </span>
          ) : null}
          {children}
          {onPlayFrom ? (
            <Tooltip content={index === -1 ? 'Play from the introduction' : 'Play from here'} describe={false}>
              <button
                type="button"
                aria-label={playLabel}
                onClick={() => onPlayFrom(index)}
                className="relative ml-2 inline-grid size-7 -translate-y-px place-items-center rounded-full bg-surface align-middle text-skill-ink shadow-[0_1px_2px_rgb(23_26_46/0.12)] not-italic transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-skill hover:text-white"
              >
                <Play aria-hidden="true" className="ml-px size-3.5" fill="currentColor" strokeWidth={1.5} />
              </button>
            </Tooltip>
          ) : null}
        </p>
      </div>
    </li>
  );
}

/** The nearest ancestor that scrolls on its own (not the page). */
function scrollParent(element: HTMLElement): HTMLElement | null {
  let node = element.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    try {
      const { overflowY } = window.getComputedStyle(node);
      if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    } catch {
      return null;
    }
    node = node.parentElement;
  }
  return null;
}

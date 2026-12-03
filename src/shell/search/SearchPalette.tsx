import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import {
  BookMarked, BookOpen, CalendarRange, CornerDownLeft, FileText, Headphones, Languages, LayoutList, Mail, MessageCircle, Mic, PenLine,
  Puzzle, Search, Timer, Wrench, type LucideIcon,
} from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { Chip, cx, Input, Kbd, Modal, SkillScope, useIsMobile } from '@/ui';
import { formatCount } from '../contentStats';
import { NAV_ITEMS } from '../nav';
import { buildSearchIndex, groupHits, highlightRanges, searchItems, type SearchGroup, type SearchItem, type SearchKind } from './searchIndex';
import { closeSearch, takeInitialQuery, useSearchOpen, useSearchRequest } from './searchStore';

const KIND_ICONS: Record<Exclude<SearchKind, 'section'>, LucideIcon> = {
  tool: Wrench,
  reading: BookOpen,
  listening: Headphones,
  task1: LayoutList,
  essay: PenLine,
  letter: Mail,
  sample: FileText,
  part1: MessageCircle,
  cue: Mic,
  deck: Languages,
  grammar: Puzzle,
  mock: Timer,
  article: BookMarked,
  plan: CalendarRange,
};

const NAV_ICONS = new Map(NAV_ITEMS.map((item) => [item.to, item.icon]));

function iconFor(item: SearchItem): LucideIcon {
  if (item.kind === 'section') {
    // A sub-page (e.g. /writing/samples) borrows its section's icon, so every row reads at a glance.
    const section = `/${item.route.split('/')[1] ?? ''}`;
    return NAV_ICONS.get(item.route) ?? NAV_ICONS.get(section) ?? Search;
  }
  return KIND_ICONS[item.kind];
}

/** Suggested searches, kept only when they find something in the current bank. */
const SUGGESTIONS = ['True false not given', 'Opinion essay', 'Map', 'Present perfect', 'Environment', 'Band calculator'];

function Highlighted({ text, query }: { text: string; query: string }) {
  const ranges = highlightRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([start, end], i) => {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={i} className="rounded-[0.2em] bg-skill-soft px-px font-extrabold text-skill-ink">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

function ResultRow({ item, query, active, id, onHover, onPick }: { item: SearchItem; query: string; active: boolean; id: string; onHover: () => void; onPick: () => void }) {
  const Icon = iconFor(item);
  return (
    <SkillScope skill={item.scope} as="div">
      <div
        id={id}
        role="option"
        aria-selected={active}
        data-active={active || undefined}
        onMouseMove={onHover}
        onClick={onPick}
        className={cx('flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors', active ? 'bg-skill-soft' : 'hover:bg-surface-2')}
      >
        <span
          aria-hidden="true"
          className={cx(
            'grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5',
            item.kind === 'section' || item.kind === 'tool' ? 'bg-skill-soft text-skill-ink' : 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_6px_14px_-8px_var(--skill)]',
            active && (item.kind === 'section' || item.kind === 'tool') && 'bg-surface',
          )}
        >
          <Icon strokeWidth={2.25} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[0.9375rem] font-bold text-ink">
            <Highlighted text={item.title} query={query} />
          </span>
          <span className="block truncate text-sm text-muted">{item.subtitle}</span>
        </span>
        {active ? <CornerDownLeft aria-hidden="true" className="hidden size-4 shrink-0 text-skill-ink sm:block" /> : null}
      </div>
    </SkillScope>
  );
}

/** Command palette over the whole app and content bank. Opened with Cmd/Ctrl+K, "/", or the search buttons. */
export function SearchPalette() {
  const open = useSearchOpen();
  const request = useSearchRequest();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const listId = `${baseId}-list`;

  // Built on first open, then cached: a few hundred light entries from the manifest.
  const [index, setIndex] = useState<SearchItem[] | null>(null);
  useEffect(() => {
    if (!open) return;
    setIndex((current) => current ?? buildSearchIndex(manifest));
    setQuery(takeInitialQuery());
    setActiveIndex(0);
  }, [open, request]);

  /** Replace the query from a button (Clear, a suggestion) and put the caret back in the box. */
  const setQueryFromButton = (text: string) => {
    setQuery(text);
    setActiveIndex(0);
    inputRef.current?.focus({ preventScroll: true });
  };

  const groups: SearchGroup[] = useMemo(() => {
    if (!index) return [];
    if (!query.trim()) {
      const go = index.filter((item) => item.group === 'go' && (item.kind === 'tool' || item.id.startsWith('nav:')));
      return [{ id: 'go', label: 'Jump to', hits: go.map((item) => ({ item, score: 0 })) }];
    }
    return groupHits(searchItems(index, query, 60), 6);
  }, [index, query]);

  const flat = useMemo(() => groups.flatMap((group) => group.hits.map((hit) => hit.item)), [groups]);
  const active = flat[Math.min(activeIndex, flat.length - 1)] ?? null;
  const optionId = (i: number) => `${baseId}-opt-${i}`;

  const suggestions = useMemo(() => (index ? SUGGESTIONS.filter((s) => searchItems(index, s, 1).length > 0).slice(0, 4) : []), [index]);

  useEffect(() => {
    if (!open || !active) return;
    const node = listRef.current?.querySelector<HTMLElement>('[data-active]');
    try {
      node?.scrollIntoView({ block: 'nearest' });
    } catch {
      /* old engines without scrollIntoView options */
    }
  }, [open, active]);

  const pick = (item: SearchItem | null) => {
    if (!item) return;
    closeSearch();
    navigate(item.route);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((i) => (Math.min(i, flat.length - 1) + step + flat.length) % flat.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(active);
    } else if (event.key === 'Escape' && query) {
      // First Esc clears the box; the next one closes the palette.
      event.preventDefault();
      setQuery('');
      setActiveIndex(0);
    }
  };

  const counts = manifest.counts ?? {};
  const placeholder = mobile ? 'Search everything' : 'Search passages, words, lessons, tools...';
  let running = -1;

  return (
    <Modal
      open={open}
      onClose={closeSearch}
      aria-label="Search Cloud Nine"
      size="lg"
      hideClose
      className="self-start sm:mt-[9vh]"
      footer={
        mobile ? undefined : (
          <div className="flex items-center gap-4 text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> to move
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Kbd>Enter</Kbd> to open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Kbd>Esc</Kbd> to close
            </span>
          </div>
        )
      }
    >
      <div className="-mx-1">
        <Input
          ref={inputRef}
          data-autofocus
          size="lg"
          icon={Search}
          value={query}
          onValueChange={(text) => {
            setQuery(text);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Search"
          role="combobox"
          aria-expanded={flat.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active ? optionId(flat.indexOf(active)) : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          trailing={
            query ? (
              <button type="button" onClick={() => setQueryFromButton('')} className="mr-1 rounded-lg px-2 py-1 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink">
                Clear
              </button>
            ) : null
          }
        />
        {!query.trim() ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
            <span className="text-sm text-muted">
              Search {formatCount((counts.readingSets ?? 0) + (counts.listeningSets ?? 0))} practice sets, {formatCount(counts.vocabItems ?? 0)} words and more. Try:
            </span>
            {suggestions.map((s) => (
              <Chip key={s} size="sm" onClick={() => setQueryFromButton(s)}>
                {s}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="-mx-1 mt-3 max-h-[min(58dvh,30rem)] overflow-y-auto overscroll-contain pb-1">
        {flat.length === 0 && query.trim() ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <EmptyArt kind="no-results" size={140} />
            <p className="font-display text-lg font-extrabold text-ink">No matches for “{query.trim()}”</p>
            <p className="max-w-xs text-sm text-muted">Try a shorter word, or check the spelling.</p>
          </div>
        ) : (
          groups.map((group) => {
            const headingId = `${baseId}-g-${group.id}`;
            return (
              <div key={group.id} role="group" aria-labelledby={headingId} className="pb-1">
                <div id={headingId} className="px-2.5 pb-1.5 pt-2 font-display text-xs font-extrabold uppercase tracking-[0.12em] text-faint">
                  {group.label}
                </div>
                {group.hits.map((hit) => {
                  running += 1;
                  const i = running;
                  return (
                    <ResultRow
                      key={hit.item.id}
                      id={optionId(i)}
                      item={hit.item}
                      query={query}
                      active={active?.id === hit.item.id}
                      onHover={() => setActiveIndex(i)}
                      onPick={() => pick(hit.item)}
                    />
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}

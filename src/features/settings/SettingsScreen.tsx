/**
 * /settings: seven grouped cards (Profile, Appearance, Sound and voice, Learning, Reminders, Your data, About). Every control
 * writes to its store at once and a small "Saved" toast confirms it; there is no Save button to forget.
 * A jump row (phones) or a sticky side list (desktop) moves between cards; `?section=data` opens at a card.
 */
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { useSearchParams } from 'react-router';
import { Mascot } from '@/graphics/art';
import { useProfile } from '@/store';
import { cx, Page, PageHeader, SkillScope, useReducedMotion } from '@/ui';
import { scrollToElement } from './logic/browser';
import { SectionBoundary } from './parts/SectionBoundary';
import { activeSectionFrom, parseSection, readingLine, sectionDomId, SECTIONS, type SectionId, type SectionMeta } from './logic/sections';
import { AboutSection } from './sections/AboutSection';
import { AppearanceSection } from './sections/AppearanceSection';
import { DataSection } from './sections/DataSection';
import { LearningSection } from './sections/LearningSection';
import { ProfileSection } from './sections/ProfileSection';
import { RemindersSection } from './sections/RemindersSection';
import { SoundSection } from './sections/SoundSection';

const VIEWS: Record<SectionId, ComponentType<{ meta: SectionMeta; index: number }>> = {
  profile: ProfileSection,
  appearance: AppearanceSection,
  sound: SoundSection,
  learning: LearningSection,
  reminders: RemindersSection,
  data: DataSection,
  about: AboutSection,
};

function useActiveSection(): [SectionId | null, (id: SectionId) => void] {
  const [active, setActive] = useState<SectionId | null>(SECTIONS[0]?.id ?? null);
  const lock = useRef(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (Date.now() < lock.current) return; // a jump is scrolling: keep the chosen chip lit
      const tops = SECTIONS.map((s) => ({ id: s.id, top: document.getElementById(sectionDomId(s.id))?.getBoundingClientRect().top ?? Infinity }));
      // At the very bottom the last short card may never reach the line: light it anyway.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive(atEnd ? (SECTIONS[SECTIONS.length - 1]?.id ?? null) : activeSectionFrom(tops, readingLine(window.innerHeight)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    measure();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  const choose = useCallback((id: SectionId) => {
    lock.current = Date.now() + 900;
    setActive(id);
  }, []);
  return [active, choose];
}

export function SettingsScreen() {
  const [params, setParams] = useSearchParams();
  const reduce = useReducedMotion();
  const name = useProfile((s) => s.profile.name.trim());
  const [active, choose] = useActiveSection();
  const row = useRef<HTMLUListElement>(null);

  // Keep the lit chip visible in the phone's scrolling row (the desktop list never scrolls).
  useEffect(() => {
    const list = row.current;
    const chip = active ? list?.querySelector<HTMLElement>(`[data-section="${active}"]`) : null;
    if (!list || !chip || list.scrollWidth <= list.clientWidth) return;
    const left = chip.offsetLeft - list.offsetLeft - 16;
    const right = left + chip.offsetWidth + 32;
    if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
      try {
        list.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
      } catch {
        list.scrollLeft = Math.max(0, left);
      }
    }
  }, [active, reduce]);

  // Deep link: /settings?section=data opens at that card after the first paint. The section is read once, so the
  // effect's deps are stable: lighting the chip re-renders, and a re-run cleanup must not cancel the scroll.
  const [initialSection] = useState(() => parseSection(params.get('section')));
  useEffect(() => {
    if (!initialSection) return;
    choose(initialSection);
    const id = window.setTimeout(() => scrollToElement(document.getElementById(sectionDomId(initialSection)), true), 60);
    return () => window.clearTimeout(id);
  }, [initialSection, choose]);

  const jump = (id: SectionId) => {
    choose(id);
    scrollToElement(document.getElementById(sectionDomId(id)), reduce);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('section', id);
      return next;
    }, { replace: true, preventScrollReset: true });
  };

  return (
    <Page skill="brand" title="Settings">
      <PageHeader
        eyebrow="Settings"
        title={name ? `Make it yours, ${name}` : 'Make it yours'}
        subtitle="Changes save as you go. Nothing leaves this device."
        art={<Mascot mood="wink" size={112} animated className="h-auto w-24 sm:w-28" />}
      />

      <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        {/* Phones and tablets: a sticky row of jump chips under the top bar. Desktop: a sticky list. */}
        <nav
          aria-label="Settings sections"
          className={cx(
            'sticky top-[calc(3.5rem+var(--sa-top))] z-20 -mx-4 mb-4 bg-bg/85 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6',
            'lg:top-6 lg:mx-0 lg:mb-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none',
          )}
        >
          <ul
            ref={row}
            className="no-scrollbar flex gap-2 overflow-x-auto pr-6 lg:pr-0 mask-[linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] lg:flex-col lg:gap-1 lg:overflow-visible lg:mask-none"
          >
            {SECTIONS.map((s) => {
              const on = active === s.id;
              const Icon = s.icon;
              return (
                <li key={s.id} data-section={s.id} className="shrink-0">
                  <SkillScope skill={s.tone}>
                    <a
                      href={`#/settings?section=${s.id}`}
                      aria-current={on ? 'true' : undefined}
                      onClick={(event) => {
                        event.preventDefault();
                        jump(s.id);
                      }}
                      className={cx(
                        'group flex items-center gap-2 rounded-full border px-3.5 py-2 font-display text-sm font-bold whitespace-nowrap transition-colors duration-150',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                        'lg:rounded-2xl lg:border-transparent lg:px-3 lg:py-2.5',
                        on ? 'border-skill/40 bg-skill-soft text-skill-ink' : 'border-line bg-surface text-muted hover:text-ink lg:bg-transparent lg:hover:bg-surface-2',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cx(
                          'grid size-6 place-items-center rounded-lg transition-colors duration-150 lg:size-8 lg:rounded-xl',
                          on ? 'bg-linear-to-br from-skill-from to-skill-to text-white' : 'bg-surface-3 text-muted group-hover:text-ink',
                        )}
                      >
                        <Icon className="size-3.5 lg:size-4" strokeWidth={2.4} />
                      </span>
                      {s.label}
                    </a>
                  </SkillScope>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          {SECTIONS.map((s, i) => {
            const View = VIEWS[s.id];
            return (
              <SectionBoundary key={s.id} meta={s} index={i}>
                <View meta={s} index={i} />
              </SectionBoundary>
            );
          })}
          <p className="pb-2 text-center text-sm text-faint">All changes are saved on this device as you make them.</p>
        </div>
      </div>
    </Page>
  );
}

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Cloud, Moon, Sparkles, Sun } from 'lucide-react';
import { Badge, FilterChips, Page, PageHeader, SKILL_META, SKILLS, Segmented, Toaster, cx, type SkillScopeKey } from '@/ui';
import { DemoCloud, useGalleryTheme, type Theme } from './parts';
import { ActionsSection } from './sections/Actions';
import { ContentSection } from './sections/Content';
import { DataSection } from './sections/Data';
import { FormsSection } from './sections/Forms';
import { FoundationsSection } from './sections/Foundations';
import { NavigationSection } from './sections/Navigation';
import { OverlaysSection } from './sections/Overlays';
import { StatesSection } from './sections/States';

const SECTIONS = [
  { id: 'foundations', label: 'Foundations' },
  { id: 'buttons', label: 'Buttons and cards' },
  { id: 'data', label: 'Badges and progress' },
  { id: 'navigation', label: 'Tabs and steps' },
  { id: 'overlays', label: 'Overlays' },
  { id: 'forms', label: 'Forms' },
  { id: 'states', label: 'Feedback' },
  { id: 'layout', label: 'Layout and timers' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

const SKILL_OPTIONS = [
  { value: 'brand' as const, label: 'Brand', icon: Cloud },
  ...SKILLS.map((key) => ({ value: key, label: SKILL_META[key].label, icon: SKILL_META[key].icon })),
];

/* A section counts as current once its top has scrolled up past the sticky jump bar. */
const ACTIVE_LINE = 160;

/** Which gallery section is being read (for the jump bar highlight): the last one whose top is above the line. */
function useActiveSection(): SectionId {
  const [active, setActive] = useState<SectionId>('foundations');
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current: SectionId = SECTIONS[0].id;
      for (const section of SECTIONS) {
        const element = document.getElementById(`kit-${section.id}`);
        if (element && element.getBoundingClientRect().top <= ACTIVE_LINE) current = section.id;
      }
      setActive(current);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    // Capture phase catches the window and any scrolling app-shell container alike.
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      document.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, []);
  return active;
}

/** Keeps the highlighted jump-bar pill visible when the bar itself scrolls sideways (phones). */
function useKeepActiveInView(row: RefObject<HTMLDivElement | null>, active: SectionId) {
  useEffect(() => {
    const container = row.current;
    const pill = container?.querySelector<HTMLElement>(`[data-section="${active}"]`);
    if (!container || !pill) return;
    // The row is `relative`, so offsetLeft is measured from its own left edge.
    const left = pill.offsetLeft;
    const right = left + pill.offsetWidth;
    if (left < container.scrollLeft || right > container.scrollLeft + container.clientWidth) {
      try {
        container.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' });
      } catch {
        container.scrollLeft = Math.max(0, left - 16);
      }
    }
  }, [row, active]);
}

function jumpTo(id: SectionId) {
  try {
    document.getElementById(`kit-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    /* smooth scrolling is a nicety only */
  }
}

/** Living reference for the UI kit: every component in every variant and state. Routed at /kit. */
export function KitGallery() {
  const [theme, setTheme] = useGalleryTheme();
  const [skill, setSkill] = useState<SkillScopeKey>('brand');
  const active = useActiveSection();
  const jumpRow = useRef<HTMLDivElement>(null);
  useKeepActiveInView(jumpRow, active);

  return (
    <Page skill={skill} title="UI kit">
      <PageHeader
        eyebrow="Design system"
        eyebrowIcon={Sparkles}
        title="Cloud Nine UI kit"
        subtitle="Every building block of the app, in every variant and state. Friendly shapes, soft depth and one colour per skill, in light and dark."
        art={<DemoCloud className="animate-float" />}
        actions={
          <Segmented<Theme>
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
            ]}
          />
        }
      />

      <div className="rounded-3xl border border-line/70 bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display [word-spacing:0.06em] text-sm font-extrabold tracking-tight text-ink">Skill colour</p>
          <Badge tone="skill" size="sm">
            {skill === 'brand' ? 'skill-brand' : SKILL_META[skill].scope}
          </Badge>
        </div>
        <FilterChips<SkillScopeKey> label="Skill colour scope" value={skill} onChange={setSkill} options={SKILL_OPTIONS} size="sm" className="mt-1.5" />
        <p className="mt-1 text-sm text-muted">Everything below uses the semantic skill tokens, so one class on the page recolours buttons, bars, chips and focus states together.</p>
      </div>

      {/* Solid, not frosted: a translucent bar let headings ghost through it while scrolling. */}
      <nav aria-label="Gallery sections" className="sticky top-2 z-30 mt-4 rounded-full border border-line/70 bg-surface px-2 shadow-raised">
        <div ref={jumpRow} className="no-scrollbar relative flex gap-1.5 overflow-x-auto py-1.5">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              data-section={section.id}
              aria-current={active === section.id ? 'true' : undefined}
              onClick={() => jumpTo(section.id)}
              className={cx(
                'h-8 shrink-0 whitespace-nowrap rounded-full px-3.5 font-display [word-spacing:0.06em] text-[0.8125rem] font-bold transition-colors duration-150',
                active === section.id ? 'bg-skill-ink text-surface' : 'text-muted hover:bg-surface-3 hover:text-ink',
              )}
            >
              {section.label}
            </button>
          ))}
        </div>
      </nav>

      <FoundationsSection />
      <ActionsSection />
      <DataSection />
      <NavigationSection />
      <OverlaysSection />
      <FormsSection />
      <StatesSection />
      <ContentSection />

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line/70 bg-surface-2/70 px-5 py-4 text-sm text-muted">
        <p>
          Import everything from <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs text-ink">@/ui</code>. The written reference is <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs text-ink">docs/handoff/ui-kit.md</code>.
        </p>
        <Badge tone="brand" icon={Cloud}>
          Cloud Nine IELTS
        </Badge>
      </footer>

      <Toaster />
    </Page>
  );
}

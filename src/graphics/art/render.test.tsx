import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  BadgeArt, BADGE_GLYPHS, BADGE_TIERS, bandToProgress, ClimbScene, CloudDivider, EmptyArt, EMPTY_ART_KINDS, Flame,
  LevelEmblem, Logo, Mascot, MASCOT_MOODS, SkillArt, SKILL_ART_KEYS, SkyScene, Sparkles, StarField, StreakFlame,
  StudyDeskScene, TopicArt, TrophyScene, XpGem, type EmptyArtKind, type SkillArtKey,
} from './index';

afterEach(cleanup);

/** Every id in the document must be unique, and every url(#...) must point at one of them. */
function expectSoundIds(container: HTMLElement) {
  const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
  const html = container.innerHTML;
  const refs = [...html.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
  expect(refs.length).toBeGreaterThan(0);
  for (const ref of refs) expect(ids).toContain(ref);
  for (const id of ids) expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/);
  expect(html).not.toMatch(/NaN|undefined/);
}

describe('Mascot', () => {
  it('renders every mood without clashing ids', () => {
    const { container } = render(
      <div>
        {MASCOT_MOODS.map((mood) => (
          <Mascot key={mood} mood={mood} />
        ))}
        <Mascot mood="happy" animated />
      </div>,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(MASCOT_MOODS.length + 1);
    for (const mood of MASCOT_MOODS) expect(container.querySelector(`svg[data-mood="${mood}"]`)).not.toBeNull();
    expectSoundIds(container);
  });

  it('is decorative unless a label is given', () => {
    const { container, getByRole } = render(
      <div>
        <Mascot />
        <Mascot label="Nimbus says hello" size={48} />
      </div>,
    );
    const [plain, labelled] = [...container.querySelectorAll('svg')];
    expect(plain?.getAttribute('aria-hidden')).toBe('true');
    expect(plain?.getAttribute('width')).toBe('96');
    expect(labelled?.getAttribute('width')).toBe('48');
    expect(getByRole('img', { name: 'Nimbus says hello' })).toBe(labelled);
  });

  it('only animates when asked', () => {
    const still = render(<Mascot mood="wave" />);
    expect(still.container.querySelector('[class*="c9a-float"], [class*="c9a-blink"], [class*="c9a-wave"]')).toBeNull();
    cleanup();
    const moving = render(<Mascot mood="wave" animated />);
    expect(moving.container.querySelector('.c9a-float')).not.toBeNull();
    expect(moving.container.querySelector('.c9a-blink')).not.toBeNull();
    expect(moving.container.querySelector('.c9a-wave')).not.toBeNull();
  });

  it('never puts an animation class on an element that has a transform attribute', () => {
    const { container } = render(
      <div>
        {MASCOT_MOODS.map((mood) => (
          <Mascot key={mood} mood={mood} animated />
        ))}
        <TrophyScene />
        <SkyScene />
        <ClimbScene progress={0.5} band={6} />
        <StudyDeskScene />
        {EMPTY_ART_KINDS.map((kind) => (
          <EmptyArt key={kind} kind={kind} animated />
        ))}
      </div>,
    );
    const animated = [...container.querySelectorAll('[class*="c9a-"]')].filter((el) =>
      /c9a-(float|shadow|blink|wave|twinkle|rise|bob|sway|drift|pulse|spin|flame|shine|flap|flag|confetti)/.test(el.getAttribute('class') ?? ''),
    );
    expect(animated.length).toBeGreaterThan(20);
    for (const el of animated) expect(el.getAttribute('transform')).toBeNull();
  });
});

describe('SkillArt', () => {
  it('sets the skill scope class on its own root for every skill', () => {
    const { container } = render(
      <div>
        {SKILL_ART_KEYS.map((skill) => (
          <SkillArt key={skill} skill={skill} size={64} />
        ))}
      </div>,
    );
    for (const skill of SKILL_ART_KEYS) {
      const svg = container.querySelector(`svg[data-skill="${skill}"]`);
      expect(svg?.classList.contains(`skill-${skill}`)).toBe(true);
      expect(svg?.classList.contains('c9a-skill')).toBe(true);
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.getAttribute('width')).toBe('64');
    }
    expectSoundIds(container);
  });
});

describe('BadgeArt', () => {
  it('renders every glyph in every tier', () => {
    const { container } = render(
      <div>
        {BADGE_GLYPHS.flatMap((glyph) => BADGE_TIERS.map((tier) => <BadgeArt key={`${glyph}-${tier}`} glyph={glyph} tier={tier} />))}
      </div>,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(BADGE_GLYPHS.length * BADGE_TIERS.length);
    expectSoundIds(container);
  });

  it('falls back to the star for unknown glyphs', () => {
    const { container } = render(<BadgeArt glyph="unicorn" tier="gold" />);
    expect(container.querySelector('svg')?.getAttribute('data-glyph')).toBe('star');
  });

  it('shows a padlock and no shine when locked', () => {
    const locked = render(<BadgeArt glyph="flame" tier="gold" locked />);
    expect(locked.container.querySelector('svg')?.getAttribute('data-locked')).toBe('true');
    expect(locked.container.querySelector('.c9a-shine')).toBeNull();
    expect(locked.container.innerHTML).toContain('--art-lock-ink');
    cleanup();
    const open = render(<BadgeArt glyph="flame" tier="gold" />);
    expect(open.container.querySelector('svg')?.hasAttribute('data-locked')).toBe(false);
    expect(open.container.querySelector('.c9a-shine')).not.toBeNull();
    expect(open.container.innerHTML).not.toContain('--art-lock-ink');
  });
});

describe('scenes', () => {
  it('SkyScene follows the theme unless a variant is forced', () => {
    const { container } = render(
      <div>
        <SkyScene />
        <SkyScene variant="night" animated={false} />
      </div>,
    );
    const [auto, night] = [...container.querySelectorAll('svg')];
    expect(auto?.getAttribute('data-variant')).toBe('auto');
    expect(auto?.getAttribute('class')).not.toMatch(/c9a-sky--/);
    expect(night?.classList.contains('c9a-sky--night')).toBe(true);
    expect(night?.querySelector('[class*="c9a-drift"]')).toBeNull();
    expect(auto?.querySelector('[class*="c9a-drift"]')).not.toBeNull();
    expectSoundIds(container);
  });

  it('ClimbScene lights the stones the learner has reached and shows the band tag', () => {
    const { container, getByRole } = render(<ClimbScene progress={bandToProgress(6.5)} band={6.5} label="You are at band 6.5" />);
    const svg = getByRole('img', { name: 'You are at band 6.5' });
    expect(svg.getAttribute('data-reached')).toBe('3');
    const texts = [...container.querySelectorAll('text')].map((t) => t.textContent);
    expect(texts).toEqual(expect.arrayContaining(['4', '5', '6', '7', '8', '9', '6.5']));
    expectSoundIds(container);
  });

  it('ClimbScene clamps silly progress and cheers at the top', () => {
    const top = render(<ClimbScene progress={4} />);
    expect(top.container.querySelector('svg')?.getAttribute('data-reached')).toBe('6');
    expect(top.container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    cleanup();
    const bottom = render(<ClimbScene progress={Number.NaN} band={Number.NaN} />);
    expect(bottom.container.querySelector('svg')?.getAttribute('data-reached')).toBe('0');
    expect(bottom.container.innerHTML).not.toMatch(/NaN/);
  });

  it('renders the desk, trophy and every empty state', () => {
    const { container } = render(
      <div>
        <StudyDeskScene />
        <TrophyScene />
        {EMPTY_ART_KINDS.map((kind) => (
          <EmptyArt key={kind} kind={kind} />
        ))}
      </div>,
    );
    for (const kind of EMPTY_ART_KINDS) expect(container.querySelector(`svg[data-kind="${kind}"]`)).not.toBeNull();
    expectSoundIds(container);
  });
});

describe('small pieces', () => {
  it('TopicArt renders known and unknown topics', () => {
    const { container } = render(
      <div>
        <TopicArt topic="space" />
        <TopicArt topic="who-knows" size={20} />
      </div>,
    );
    expect(container.querySelector('svg[data-topic="space"]')?.getAttribute('width')).toBe('44');
    expect(container.querySelector('svg[data-topic="who-knows"]')?.getAttribute('width')).toBe('20');
    expectSoundIds(container);
  });

  it('StreakFlame announces the streak and shortens huge counts', () => {
    const { getByRole, container } = render(
      <div>
        <StreakFlame days={12} active />
        <StreakFlame days={5000} active={false} />
        <StreakFlame days={-3} active={false} />
      </div>,
    );
    expect(getByRole('img', { name: '12-day streak' }).getAttribute('data-active')).toBe('true');
    expect(getByRole('img', { name: '5000-day streak, not extended today' }).textContent).toBe('5k+');
    expect(getByRole('img', { name: '0-day streak, not extended today' }).textContent).toBe('0');
    expectSoundIds(container);
  });

  it('LevelEmblem labels the level and tags its tier', () => {
    const { getByRole } = render(
      <div>
        <LevelEmblem level={3} />
        <LevelEmblem level={20} />
        <LevelEmblem level={31} />
        <LevelEmblem level={Number.NaN} />
      </div>,
    );
    expect(getByRole('img', { name: 'Level 3' }).getAttribute('data-tier')).toBe('Meadow');
    expect(getByRole('img', { name: 'Level 20' }).getAttribute('data-tier')).toBe('Stars');
    expect(getByRole('img', { name: 'Level 31' }).getAttribute('data-tier')).toBe('Stars');
    expect(getByRole('img', { name: 'Level 1' })).toBeTruthy();
  });

  it('SkillArt and EmptyArt survive names that are not theirs, even prototype keys', () => {
    // Runtime strings (content, routes) can be anything; cast to reach the fallback the types normally prevent.
    const skill = (name: string) => name as SkillArtKey;
    const kind = (name: string) => name as EmptyArtKind;
    const { container } = render(
      <div>
        <SkillArt skill={skill('constructor')} />
        <SkillArt skill={skill('cooking')} />
        <EmptyArt kind={kind('toString')} />
        <EmptyArt kind={kind('nope')} />
      </div>,
    );
    const skills = [...container.querySelectorAll('svg[data-skill]')];
    expect(skills).toHaveLength(2);
    for (const svg of skills) {
      expect(svg.getAttribute('data-skill')).toBe('guide');
      expect(svg.getAttribute('class')).toContain('skill-guide');
    }
    expect(container.querySelectorAll('svg[data-kind]')).toHaveLength(2);
    expectSoundIds(container);
  });

  it('Logo names itself and can show the wordmark', () => {
    const mark = render(<Logo />);
    expect(mark.getByRole('img', { name: 'Cloud Nine IELTS' })).toBeTruthy();
    expect(mark.container.textContent).toBe('');
    cleanup();
    const full = render(<Logo withWordmark size={48} />);
    expect(full.getAllByRole('img', { name: 'Cloud Nine IELTS' })).toHaveLength(1);
    expect(full.container.textContent).toContain('Cloud Nine');
    expect(full.container.textContent).toContain('IELTS');
  });

  it('decorations are hidden from assistive tech', () => {
    const { container } = render(
      <div>
        <Sparkles />
        <CloudDivider />
        <StarField count={12} />
        <Flame />
        <XpGem />
      </div>,
    );
    const svgs = [...container.querySelectorAll('svg')];
    expect(svgs).toHaveLength(5);
    for (const svg of svgs) expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelectorAll('svg')[2]?.querySelectorAll('circle, path').length).toBe(12);
  });
});

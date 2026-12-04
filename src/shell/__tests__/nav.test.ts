import { describe, expect, it } from 'vitest';
import {
  activeNavId, activeTab, chromeHiddenForPath, isUnder, LEARN_IDS, MORE_IDS, NAV_ITEMS, NAV_SECTIONS, navItem, normalizePath, onboardingRedirect,
  PRACTISE_IDS, scopeForPath, titleForPath,
} from '../nav';

describe('normalizePath', () => {
  it('drops trailing slashes, query and hash', () => {
    expect(normalizePath('/reading/')).toBe('/reading');
    expect(normalizePath('/reading?x=1')).toBe('/reading');
    expect(normalizePath('/guide#faq')).toBe('/guide');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('///')).toBe('/');
    expect(normalizePath('path')).toBe('/path');
  });
});

describe('isUnder', () => {
  it('matches whole segments only', () => {
    expect(isUnder('/path', '/path')).toBe(true);
    expect(isUnder('/path/step-2', '/path')).toBe(true);
    expect(isUnder('/pathway', '/path')).toBe(false);
    expect(isUnder('/', '/')).toBe(true);
    expect(isUnder('/reading', '/')).toBe(false);
  });
});

describe('activeNavId', () => {
  it('lights home only on the root', () => {
    expect(activeNavId('/')).toBe('home');
    expect(activeNavId('')).toBe('home');
  });

  it('maps detail routes to their section', () => {
    expect(activeNavId('/reading/ac-t01-p1')).toBe('reading');
    expect(activeNavId('/listening/ls-t01-p1')).toBe('listening');
    expect(activeNavId('/writing/task2/t2-education-1')).toBe('writing');
    expect(activeNavId('/speaking/cue/cc-person-1-1')).toBe('speaking');
    expect(activeNavId('/vocabulary/deck/academic-01')).toBe('vocabulary');
    expect(activeNavId('/grammar/mistakes')).toBe('grammar');
    expect(activeNavId('/mock/result/a1')).toBe('mock');
    expect(activeNavId('/mock/academic-1')).toBe('mock');
    expect(activeNavId('/games/word-rain')).toBe('games');
    expect(activeNavId('/guide/article/overview')).toBe('guide');
    expect(activeNavId('/tools/band-calculator')).toBe('tools');
    expect(activeNavId('/progress')).toBe('progress');
    expect(activeNavId('/settings/')).toBe('settings');
    expect(activeNavId('/path')).toBe('path');
    expect(activeNavId('/learn')).toBe('learn');
    expect(activeNavId('/learn/')).toBe('learn');
  });

  it('ignores look-alike prefixes and screens outside the nav', () => {
    expect(activeNavId('/pathway')).toBeNull();
    expect(activeNavId('/learning')).toBeNull();
    expect(activeNavId('/readings')).toBeNull();
    expect(activeNavId('/welcome')).toBeNull();
    expect(activeNavId('/kit')).toBeNull();
    expect(activeNavId('/dev/charts')).toBeNull();
    expect(activeNavId('/no/such/page')).toBeNull();
  });
});

describe('activeTab', () => {
  it('groups sections under the five phone tabs', () => {
    expect(activeTab('/')).toBe('home');
    expect(activeTab('/progress')).toBe('progress');
    for (const route of ['/listening', '/reading/x', '/writing', '/speaking/simulator', '/mock', '/mock/result/a1']) expect(activeTab(route)).toBe('practise');
    for (const route of ['/learn', '/vocabulary/review', '/vocabulary/deck/academic-01', '/grammar/x', '/grammar/mistakes', '/games', '/games/daily-challenge', '/guide/faq', '/guide/article/overview']) {
      expect(activeTab(route)).toBe('learn');
    }
    for (const route of ['/path', '/tools/test-day', '/settings']) expect(activeTab(route)).toBe('more');
    expect(activeTab('/welcome')).toBeNull();
  });

  it('puts every destination under exactly one tab', () => {
    const tabs = new Set(['home', 'progress']);
    for (const item of NAV_ITEMS) {
      const homes = Number(tabs.has(item.id)) + Number(PRACTISE_IDS.includes(item.id)) + Number(LEARN_IDS.includes(item.id)) + Number(MORE_IDS.includes(item.id));
      expect(homes, item.id).toBe(1);
    }
  });

  it('keeps the learning path reachable from the More sheet', () => {
    expect(MORE_IDS).toContain('path');
  });
});

describe('nav model', () => {
  it('follows the sidebar order of the brief', () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual([null, 'Practise', 'Learn', null]);
    expect(NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.label))).toEqual([
      'Home', 'Learning path', 'Listening', 'Reading', 'Writing', 'Speaking', 'Mock tests', 'Learn', 'Vocabulary', 'Grammar', 'Guide', 'Games', 'Progress', 'Tools', 'Settings',
    ]);
    expect(NAV_SECTIONS.find((s) => s.id === 'learn')?.items.map((i) => i.id)).toEqual([...LEARN_IDS]);
  });

  it('colours skills with their own scope and the rest with the brand', () => {
    expect(navItem('reading').scope).toBe('reading');
    expect(navItem('home').scope).toBe('brand');
    expect(scopeForPath('/speaking/part1/p1-work')).toBe('speaking');
    expect(scopeForPath('/nowhere')).toBe('brand');
  });

  it('has unique ids and routes', () => {
    expect(new Set(NAV_ITEMS.map((i) => i.id)).size).toBe(NAV_ITEMS.length);
    expect(new Set(NAV_ITEMS.map((i) => i.to)).size).toBe(NAV_ITEMS.length);
  });
});

describe('titleForPath', () => {
  it('gives the section label, or the app name alone', () => {
    expect(titleForPath('/')).toBe('');
    expect(titleForPath('/reading/ac-t01-p1')).toBe('Reading');
    expect(titleForPath('/mock/result/1')).toBe('Mock tests');
    expect(titleForPath('/learn')).toBe('Learn');
    expect(titleForPath('/welcome')).toBe('Welcome');
    expect(titleForPath('/dev/art')).toBe('Developer gallery');
    expect(titleForPath('/zzz')).toBe('');
  });
});

describe('onboardingRedirect', () => {
  it('sends a new learner to /welcome', () => {
    expect(onboardingRedirect('/', false)).toBe('/welcome');
    expect(onboardingRedirect('/reading/ac-t01-p1', false)).toBe('/welcome');
  });

  it('never redirects the welcome flow itself or the dev galleries', () => {
    expect(onboardingRedirect('/welcome', false)).toBeNull();
    expect(onboardingRedirect('/welcome/step-2', false)).toBeNull();
    expect(onboardingRedirect('/kit', false)).toBeNull();
    expect(onboardingRedirect('/dev/charts', false)).toBeNull();
  });

  it('leaves onboarded learners alone', () => {
    expect(onboardingRedirect('/', true)).toBeNull();
    expect(onboardingRedirect('/welcome', true)).toBeNull();
  });
});

describe('chromeHiddenForPath', () => {
  it('hides chrome on the welcome flow only', () => {
    expect(chromeHiddenForPath('/welcome')).toBe(true);
    expect(chromeHiddenForPath('/mock/academic-1')).toBe(false);
    expect(chromeHiddenForPath('/')).toBe(false);
  });
});

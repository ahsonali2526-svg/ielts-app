import { describe, expect, it } from 'vitest';
import {
  activeNavId, activeTab, chromeHiddenForPath, isUnder, MORE_IDS, NAV_ITEMS, NAV_SECTIONS, navItem, normalizePath, onboardingRedirect,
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
  });

  it('ignores look-alike prefixes and screens outside the nav', () => {
    expect(activeNavId('/pathway')).toBeNull();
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
    expect(activeTab('/path')).toBe('path');
    expect(activeTab('/progress')).toBe('progress');
    for (const route of ['/listening', '/reading/x', '/writing', '/speaking/simulator', '/vocabulary/review', '/grammar/x']) expect(activeTab(route)).toBe('practise');
    for (const route of ['/games', '/guide/faq', '/tools/test-day', '/mock', '/settings']) expect(activeTab(route)).toBe('more');
    expect(activeTab('/welcome')).toBeNull();
  });

  it('puts every non-tab destination in exactly one sheet', () => {
    const tabs = new Set(['home', 'path', 'progress']);
    for (const item of NAV_ITEMS) {
      if (tabs.has(item.id)) continue;
      expect(Number(PRACTISE_IDS.includes(item.id)) + Number(MORE_IDS.includes(item.id))).toBe(1);
    }
  });
});

describe('nav model', () => {
  it('follows the sidebar order of the brief', () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual([null, 'Practise', 'Build', 'More', null]);
    expect(NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.label))).toEqual([
      'Home', 'Learning path', 'Listening', 'Reading', 'Writing', 'Speaking', 'Vocabulary', 'Grammar', 'Mock tests', 'Games', 'Guide', 'Tools', 'Progress', 'Settings',
    ]);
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

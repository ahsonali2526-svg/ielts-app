import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router';
import { celebrate, resetAll, useProfile } from '@/store';
import { toast, Toaster } from '@/ui';
import { AppShell } from '../AppShell';
import { CelebrationLayer } from '../celebrations/CelebrationLayer';
import { ChromeProvider, useChrome } from '../chrome';
import { TabBar } from '../MobileNav';
import { RouteError } from '../RouteStates';
import { SearchPalette } from '../search/SearchPalette';
import { closeSearch, openSearch } from '../search/searchStore';
import { statusCaption } from '../status';
import { greeting } from '../Placeholder';
import manifest from '@/content/generated/manifest.json';

/** A real reading set from the bank (read at test time, so renamed content never breaks the test). */
const READING = manifest.reading.find((r) => r.title.length > 6);
const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

beforeEach(() => {
  resetAll();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => {
    closeSearch();
    toast.dismiss();
  });
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  const { pathname } = useLocation();
  return <output data-testid="where">{pathname}</output>;
}

function renderRoutes(routes: RouteObject[], path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('useChrome', () => {
  function Probe({ hide = false, id }: { hide?: boolean; id: string }) {
    const { hidden } = useChrome({ hidden: hide });
    return <span data-testid={id}>{hidden ? 'hidden' : 'shown'}</span>;
  }

  it('hides while any screen asks and comes back when the last one lets go', () => {
    const view = render(
      <ChromeProvider>
        <Probe id="a" hide />
        <Probe id="b" hide />
      </ChromeProvider>,
    );
    expect(screen.getByTestId('a').textContent).toBe('hidden');
    view.rerender(
      <ChromeProvider>
        <Probe id="a" />
        <Probe id="b" hide />
      </ChromeProvider>,
    );
    expect(screen.getByTestId('a').textContent).toBe('hidden');
    view.rerender(
      <ChromeProvider>
        <Probe id="a" />
        <Probe id="b" />
      </ChromeProvider>,
    );
    expect(screen.getByTestId('a').textContent).toBe('shown');
  });

  it('is a harmless no-op outside the shell', () => {
    render(<Probe id="solo" hide />);
    expect(screen.getByTestId('solo').textContent).toBe('shown');
  });
});

describe('AppShell', () => {
  const routes: RouteObject[] = [
    {
      element: <AppShell />,
      children: [
        { path: '/', element: <h1>Home screen</h1> },
        { path: '/reading', element: <h1>Reading screen</h1> },
        { path: '/welcome', element: <h1>Welcome screen</h1> },
        { path: '/kit', element: <h1>Kit screen</h1> },
      ],
    },
  ];

  it('sends a learner who has not onboarded to /welcome, without navigation chrome', async () => {
    renderRoutes(routes, '/reading');
    expect(await screen.findByRole('heading', { name: 'Welcome screen' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('lets the dev galleries open before onboarding', async () => {
    renderRoutes(routes, '/kit');
    expect(await screen.findByRole('heading', { name: 'Kit screen' })).toBeTruthy();
  });

  it('shows the screen inside the navigation once onboarded, with the section marked current', async () => {
    useProfile.getState().updateProfile({ onboarded: true, name: 'Sam' });
    renderRoutes(routes, '/reading');
    expect(await screen.findByRole('heading', { name: 'Reading screen' })).toBeTruthy();
    const navs = screen.getAllByRole('navigation', { name: 'Main' });
    expect(navs.length).toBeGreaterThan(0);
    const current = screen.getAllByRole('link', { current: 'page' }).map((a) => a.textContent ?? '');
    expect(current.some((text) => text.includes('Reading'))).toBe(true);
    expect(document.title).toContain('Reading');
  });
});

describe('RouteError', () => {
  function Boom(): never {
    throw new Error('kaboom');
  }

  it('shows Nimbus, the error and a way home inside the app', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderRoutes([{ path: '/', element: <Boom />, errorElement: <RouteError /> }], '/');
    expect(await screen.findByRole('img', { name: 'Nimbus looks worried' })).toBeTruthy();
    expect(screen.getByText('kaboom')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Back to home/ }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy();
  });

  it('turns a 404 response into the friendly not-found screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderRoutes(
      [
        {
          path: '/x',
          loader: () => {
            throw new Response('Not found', { status: 404 });
          },
          element: <p>never</p>,
          errorElement: <RouteError />,
        },
      ],
      '/x',
    );
    expect(await screen.findByRole('heading', { name: 'This page has floated away' })).toBeTruthy();
  });
});

describe('CelebrationLayer', () => {
  // No confetti in jsdom (it has no canvas); reduced motion is also the path most worth covering.
  beforeEach(() => {
    document.documentElement.dataset.motion = 'reduce';
    useProfile.getState().updateProfile({ onboarded: true });
  });
  afterEach(() => {
    delete document.documentElement.dataset.motion;
  });

  it('holds cards until onboarding is finished', async () => {
    useProfile.getState().updateProfile({ onboarded: false });
    render(<CelebrationLayer />);
    act(() => celebrate({ type: 'badge', badgeId: 'b-test', tier: 'gold', glyph: 'star', title: 'Test Badge', message: 'Earned in a test.' }));
    await new Promise((r) => setTimeout(r, 1300));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useProfile.getState().updateProfile({ onboarded: true }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('shows a level-up card and closes it', async () => {
    render(
      <>
        <CelebrationLayer />
        <Toaster />
      </>,
    );
    act(() => {
      celebrate({ type: 'level', level: 5, levelTitle: 'Kite Flyer', title: 'Level 5' });
    });
    const dialog = await screen.findByRole('dialog', { name: 'Level up: level 5' });
    expect(dialog.textContent).toContain('Kite Flyer');
    fireEvent.click(screen.getByRole('button', { name: /Keep climbing/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Level up: level 5' })).toBeNull());
  });

  it('floats an XP chip and merges XP that arrives together', async () => {
    render(<CelebrationLayer />);
    act(() => {
      celebrate({ type: 'xp', amount: 25, source: 'activity' });
      celebrate({ type: 'xp', amount: 10, source: 'activity' });
    });
    expect(await screen.findByText('+35 XP')).toBeTruthy();
  });

  it('holds a streak toast until the badge card is closed', async () => {
    render(
      <>
        <CelebrationLayer />
        <Toaster />
      </>,
    );
    act(() => {
      celebrate({ type: 'streak', days: 7, milestone: true, title: '7 day streak', message: 'Come back tomorrow.' });
      celebrate({ type: 'badge', badgeId: 'b-test', tier: 'gold', glyph: 'star', title: 'Test Badge', message: 'Earned in a test.' });
    });
    expect(await screen.findByRole('dialog', { name: 'Badge unlocked: Test Badge' })).toBeTruthy();
    expect(screen.queryByText('7 day streak')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Brilliant' }));
    expect(await screen.findByText('7 day streak')).toBeTruthy();
  });
});

describe('SearchPalette', () => {
  it('finds real content and opens it with Enter', async () => {
    const router = renderRoutes(
      [
        {
          path: '*',
          element: (
            <>
              <SearchPalette />
              <Where />
            </>
          ),
        },
      ],
      '/',
    );
    act(() => openSearch());
    const input = await screen.findByRole('combobox', { name: 'Search' });
    if (!READING) throw new Error('The content bank has no reading sets');
    fireEvent.change(input, { target: { value: READING.title } });
    expect(await screen.findByRole('option', { name: new RegExp(escapeRe(READING.title)) })).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/reading\//));
  });

  it('moves through results with the arrow keys and says when nothing matches', async () => {
    renderRoutes([{ path: '*', element: <SearchPalette /> }], '/');
    act(() => openSearch('reading'));
    const input = await screen.findByRole('combobox', { name: 'Search' });
    const first = await screen.findAllByRole('option');
    expect(first[0]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]?.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1]?.id);
    fireEvent.change(input, { target: { value: 'qqqzzzxxx' } });
    expect(await screen.findByText(/No matches for/)).toBeTruthy();
  });

  it('applies a new query when openSearch is called while it is already open', async () => {
    renderRoutes([{ path: '*', element: <SearchPalette /> }], '/');
    act(() => openSearch('reading'));
    const input = await screen.findByRole<HTMLInputElement>('combobox', { name: 'Search' });
    expect(input.value).toBe('reading');
    act(() => openSearch('pencil'));
    await waitFor(() => expect(input.value).toBe('pencil'));
  });

  it('puts the caret back in the box after Clear', async () => {
    renderRoutes([{ path: '*', element: <SearchPalette /> }], '/');
    act(() => openSearch('grammar'));
    const input = await screen.findByRole<HTMLInputElement>('combobox', { name: 'Search' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });
});

describe('TabBar', () => {
  beforeEach(() => {
    document.documentElement.dataset.motion = 'reduce';
  });
  afterEach(() => {
    delete document.documentElement.dataset.motion;
  });

  it('closes the Practise sheet when you pick the section you are already in', async () => {
    renderRoutes([{ path: '*', element: <TabBar /> }], '/reading');
    fireEvent.click(screen.getByRole('button', { name: 'Practise' }));
    const sheet = await screen.findByRole('dialog', { name: 'Practise' });
    const reading = Array.from(sheet.querySelectorAll('a')).find((a) => a.textContent?.includes('Reading'));
    expect(reading?.getAttribute('aria-current')).toBe('page');
    if (reading) fireEvent.click(reading);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Practise' })).toBeNull());
  });

  it('shows Home, Practise, Learn, Progress and More, with Learn lit on its sections', () => {
    renderRoutes([{ path: '*', element: <TabBar /> }], '/vocabulary/review');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(Array.from(nav.querySelectorAll('li')).map((li) => li.textContent)).toEqual(['Home', 'Practise', 'Learn', 'Progress', 'More']);
    const learn = screen.getByRole('link', { name: 'Learn' });
    expect(learn.getAttribute('href')).toBe('/learn');
    expect(learn.getAttribute('aria-current')).toBe('page');
  });

  it('keeps the learning path one tap away in the More sheet', async () => {
    renderRoutes([{ path: '*', element: <TabBar /> }], '/path');
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    const sheet = await screen.findByRole('dialog', { name: 'More' });
    const path = Array.from(sheet.querySelectorAll('a')).find((a) => a.textContent?.includes('Learning path'));
    expect(path?.getAttribute('href')).toBe('/path');
    expect(path?.getAttribute('aria-current')).toBe('page');
  });
});

describe('statusCaption', () => {
  it('reads naturally for every case', () => {
    expect(statusCaption(12, 60, 4)).toBe('12 days · 60 XP to go');
    expect(statusCaption(1, 1250, 9)).toBe('1 day · 1,250 XP to go');
    expect(statusCaption(0, 100, 1)).toBe('100 XP to level 2');
    expect(statusCaption(0, null, 20)).toBe('Top level reached');
    expect(statusCaption(30, null, 20)).toBe('30 days · top level');
  });
});

describe('greeting', () => {
  it('greets by the time of day, with the first name when there is one', () => {
    expect(greeting(8, 'Sam Lee')).toBe('Good morning, Sam');
    expect(greeting(13, '')).toBe('Good afternoon');
    expect(greeting(19, '  Priya ')).toBe('Good evening, Priya');
    expect(greeting(2, 'Ana')).toBe('Good evening, Ana');
  });
});

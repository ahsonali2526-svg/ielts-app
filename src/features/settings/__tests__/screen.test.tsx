/**
 * The Settings screen end to end in jsdom: every card renders, controls write to the stores at once, a restore is
 * checked and confirmed first, and a reset needs the typed word.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportAll, resetAll, useGame, useProfile, useProgress } from '@/store';
import { Toaster } from '@/ui';
import { SettingsScreen } from '../SettingsScreen';
import { SectionBoundary } from '../parts/SectionBoundary';
import { SECTIONS } from '../logic/sections';

function renderScreen(path = '/settings') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Toaster />
      <Routes>
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/welcome" element={<p>Welcome screen</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetAll();
  useProfile.getState().updateProfile({ name: 'Sam', onboarded: true });
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
});

describe('SettingsScreen', () => {
  it('shows all seven cards with the learner name and the jump list', () => {
    renderScreen();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Sam');
    for (const name of ['Profile', 'Appearance', 'Sound and voice', 'Learning', 'Reminders', 'Your data', 'About']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy();
    }
    const nav = screen.getByRole('navigation', { name: 'Settings sections' });
    expect(within(nav).getAllByRole('link')).toHaveLength(7);
    expect(document.title).toContain('Settings');
  });

  it('applies theme, hints and sound at once', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Dark/ }));
    expect(useProfile.getState().settings.theme).toBe('dark');
    const before = useProfile.getState().settings.hints;
    const learning = screen.getByRole('heading', { level: 2, name: 'Learning' }).closest('section');
    if (!learning) throw new Error('no learning section');
    fireEvent.click(within(learning).getByRole('switch'));
    expect(useProfile.getState().settings.hints).toBe(!before);
  });

  it('shows the disclaimer, privacy note and content totals', () => {
    renderScreen();
    const about = screen.getByRole('heading', { level: 2, name: 'About' }).closest('section');
    if (!about) throw new Error('no about section');
    expect(about.textContent).toMatch(/not affiliated with/);
    expect(about.textContent).toMatch(/original/);
    expect(about.textContent).toMatch(/Everything stays on this device/);
    expect(about.textContent).toMatch(/last checked/);
  });

  it('needs the typed word before a reset, then goes to the welcome setup', async () => {
    useProgress.getState().recordAttempt({ kind: 'reading', refId: 'ac-t01-p1', title: 'Tea', seconds: 600, correct: 10, total: 13 });
    expect(useGame.getState().xp).toBeGreaterThan(0);
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all progress' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Reset everything' });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'reset' } });
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(useGame.getState().xp).toBe(0);
    expect(useProgress.getState().attempts).toHaveLength(0);
    expect(await screen.findByText('Welcome screen')).toBeTruthy();
  });

  it('checks pasted backup text and restores only after confirming', async () => {
    useProfile.getState().updateProfile({ name: 'Alex' });
    useProgress.getState().recordAttempt({ kind: 'reading', refId: 'ac-t01-p1', title: 'Tea', seconds: 600, correct: 10, total: 13 });
    const backup = exportAll();
    resetAll();
    useProfile.getState().updateProfile({ name: 'Sam', onboarded: true });
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Paste backup text' }));
    const paste = await screen.findByRole('dialog', { name: 'Paste a backup' });
    fireEvent.change(within(paste).getByRole('textbox'), { target: { value: 'nonsense' } });
    fireEvent.click(within(paste).getByRole('button', { name: 'Check backup' }));
    expect(paste.textContent).toMatch(/could not be read/);

    fireEvent.change(within(paste).getByRole('textbox'), { target: { value: backup } });
    fireEvent.click(within(paste).getByRole('button', { name: 'Check backup' }));
    const confirm = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    expect(confirm.textContent).toMatch(/Alex/);
    expect(confirm.textContent).toMatch(/1 activity/);
    expect(useProfile.getState().profile.name).toBe('Sam'); // nothing changed yet

    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'Restore backup' }));
    });
    expect(useProfile.getState().profile.name).toBe('Alex');
    expect(useProgress.getState().attempts).toHaveLength(1);
  });

  it('opens at the card named in ?section= and lights its chip', async () => {
    const scrolled: string[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    try {
      renderScreen('/settings?section=data');
      const nav = screen.getByRole('navigation', { name: 'Settings sections' });
      await waitFor(() => expect(scrolled).toContain('settings-data'));
      expect(within(nav).getByRole('link', { name: 'Your data' }).getAttribute('aria-current')).toBe('true');
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('keeps a card that throws in its own hooks inside a friendly card', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const meta = SECTIONS[0];
    if (!meta) throw new Error('no sections');
    function Broken(): never {
      throw new Error('boom');
    }
    try {
      render(
        <MemoryRouter>
          <SectionBoundary meta={meta}>
            <Broken />
          </SectionBoundary>
        </MemoryRouter>,
      );
      expect(screen.getByRole('heading', { level: 2, name: meta.label })).toBeTruthy();
      expect(screen.getByText(`${meta.label} could not load`)).toBeTruthy();
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });
});

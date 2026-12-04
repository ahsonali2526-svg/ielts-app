/**
 * Your data inside the Android app: the backup goes through the share sheet (mocked here), never a browser
 * download, and the learner only hears it was saved when the share actually went through.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const share = vi.hoisted(() => ({ result: 'shared' as 'shared' | 'cancelled' | 'failed', calls: [] as { text: string; fileName: string }[] }));

vi.mock('@/lib/native/notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/native/notifications')>()),
  isNative: () => true,
  cancelAllReminders: vi.fn(async () => {}),
}));
vi.mock('@/lib/native/share', () => ({
  shareTextFile: vi.fn(async (text: string, fileName: string) => {
    share.calls.push({ text, fileName });
    return share.result;
  }),
}));

import { resetAll, useProfile } from '@/store';
import { toast, Toaster } from '@/ui';
import { SECTIONS } from '../logic/sections';
import { DataSection } from '../sections/DataSection';

function renderCard() {
  const meta = SECTIONS.find((s) => s.id === 'data');
  if (!meta) throw new Error('no data section');
  return render(
    <MemoryRouter>
      <Toaster />
      <DataSection meta={meta} index={0} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetAll();
  useProfile.getState().updateProfile({ name: 'Sam', onboarded: true });
  share.calls = [];
  share.result = 'shared';
  act(() => toast.dismiss());
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
});

describe('DataSection in the Android app', () => {
  it('shares the backup file instead of downloading it', async () => {
    renderCard();
    expect(screen.queryByRole('button', { name: 'Download backup' })).toBeNull();
    expect(screen.getByText(/lives on this phone only/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save or share backup' }));
    });
    expect(share.calls).toHaveLength(1);
    expect(share.calls[0]?.fileName).toMatch(/^cloud-nine-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(share.calls[0]?.text ?? '{}')).toMatchObject({ app: 'cloud-nine-ielts', format: 2 });
    expect(await screen.findByText('Backup ready')).toBeTruthy();
  });

  it('does not claim a save when the share sheet is closed or fails', async () => {
    share.result = 'cancelled';
    renderCard();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save or share backup' }));
    });
    expect(await screen.findByText('Backup not saved')).toBeTruthy();
    expect(screen.queryByText('Backup ready')).toBeNull();

    share.result = 'failed';
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save or share backup' }));
    });
    expect(await screen.findByText('The backup could not be saved')).toBeTruthy();
    expect(screen.queryByText('Backup ready')).toBeNull();
  });

  it('offers any file type when choosing a backup to restore', () => {
    const { container } = renderCard();
    const input = container.querySelector('input[type="file"]');
    expect(input?.getAttribute('accept')).toBeNull();
  });
});

import { useRef, useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bookmark } from 'lucide-react';
import { Button, ConfirmDialog, IconButton, Modal, Sheet, type ModalProps } from '@/ui';

beforeEach(() => {
  // Skip spring animations so dialogs leave the DOM straight away.
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
  document.body.style.overflow = '';
});

function Harness({ onClose, ...props }: Partial<ModalProps> & { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Modal
        title="Quick check"
        description="Ten questions."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Not now
            </Button>
            <Button onClick={() => setOpen(false)}>Start</Button>
          </>
        }
        {...props}
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <input aria-label="Name" />
      </Modal>
    </>
  );
}

const dialog = () => screen.getByRole('dialog');

describe('Modal', () => {
  it('renders nothing while closed', () => {
    render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens as a labelled, modal dialog in a portal', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByText('Open'));
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Quick check' })).toBeTruthy();
    expect(dialog().getAttribute('aria-describedby')).toBeTruthy();
    expect(container.contains(dialog())).toBe(false);
    expect(document.body.contains(dialog())).toBe(true);
  });

  it('moves focus into the dialog on open', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('Open'));
    expect(document.activeElement).toBe(dialog());
  });

  it('focuses a [data-autofocus] element or the initialFocus ref when given', async () => {
    const user = userEvent.setup();
    function WithRef() {
      const ref = useRef<HTMLInputElement>(null);
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <Modal open={open} onClose={() => setOpen(false)} title="Name" initialFocus={ref}>
            <input aria-label="First" />
            <input aria-label="Second" ref={ref} />
          </Modal>
        </>
      );
    }
    render(<WithRef />);
    await user.click(screen.getByText('Open'));
    expect(document.activeElement).toBe(screen.getByLabelText('Second'));
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const trigger = screen.getByText('Open');
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps Tab inside the dialog, wrapping in both directions', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText('Open'));
    const close = screen.getByRole('button', { name: 'Close' });
    const start = screen.getByRole('button', { name: 'Start' });

    await user.tab();
    expect(document.activeElement).toBe(close);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(start);
    await user.tab();
    expect(document.activeElement).toBe(close);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(start);
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it('closes when the backdrop is clicked, and with the close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await user.click(screen.getByText('Open'));
    const scrim = document.querySelector<HTMLElement>('[data-dialog-scrim]');
    expect(scrim).not.toBeNull();
    if (scrim) await user.click(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('Open'));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ignores Escape and the backdrop when not dismissable', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} dismissable={false} hideClose />);
    await user.click(screen.getByText('Open'));
    await user.keyboard('{Escape}');
    const scrim = document.querySelector<HTMLElement>('[data-dialog-scrim]');
    if (scrim) await user.click(scrim);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(dialog()).toBeTruthy();
  });

  it('locks page scroll while open and restores it after', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(document.body.style.overflow).toBe('');
    await user.click(screen.getByText('Open'));
    expect(document.body.style.overflow).toBe('hidden');
    await user.keyboard('{Escape}');
    expect(document.body.style.overflow).toBe('');
  });

  it('lets a tooltip take the first Escape, and closes on the next one', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Word card" hideClose>
        <IconButton label="Save word" icon={Bookmark} />
      </Modal>,
    );
    await user.tab();
    expect(screen.getByRole('tooltip').textContent).toBe('Save word');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets only the top dialog handle Escape when stacked', async () => {
    const user = userEvent.setup();
    const closeOuter = vi.fn();
    const closeInner = vi.fn();
    function Stacked() {
      const [inner, setInner] = useState(true);
      return (
        <>
          <Modal open onClose={closeOuter} title="Outer">
            <p>outer</p>
          </Modal>
          <Modal
            open={inner}
            onClose={() => {
              closeInner();
              setInner(false);
            }}
            title="Inner"
          >
            <p>inner</p>
          </Modal>
        </>
      );
    }
    render(<Stacked />);
    await user.keyboard('{Escape}');
    expect(closeInner).toHaveBeenCalledTimes(1);
    expect(closeOuter).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('hidden');
    await user.keyboard('{Escape}');
    expect(closeOuter).toHaveBeenCalledTimes(1);
  });
});

describe('Sheet', () => {
  it('is a modal dialog that closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} title="Audio settings" side="bottom">
        <p>Body</p>
      </Sheet>,
    );
    const sheet = screen.getByRole('dialog', { name: 'Audio settings' });
    expect(sheet.dataset.side).toBe('bottom');
    expect(document.activeElement).toBe(sheet);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the right-hand panel on desktop for side="auto"', () => {
    render(
      <Sheet open onClose={() => undefined} title="Panel">
        <p>Body</p>
      </Sheet>,
    );
    // jsdom has no matchMedia, so the kit treats it as a desktop viewport.
    expect(screen.getByRole('dialog').dataset.side).toBe('right');
  });
});

describe('ConfirmDialog', () => {
  it('is an alertdialog that reports the choice', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog open title="Leave the test?" message="Your answers are saved." confirmLabel="Leave" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('alertdialog', { name: 'Leave the test?' })).toBeTruthy();
    // For a normal question the confirm button is focused first.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Leave' }));
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('focuses Cancel first for a destructive question', () => {
    render(<ConfirmDialog open tone="danger" title="Reset all progress?" confirmLabel="Reset" onConfirm={() => undefined} onCancel={() => undefined} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
});

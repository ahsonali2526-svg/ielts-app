import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Segmented, TabPanel, Tabs } from '@/ui';

afterEach(cleanup);

type Key = 'listening' | 'reading' | 'writing' | 'speaking';

function Harness({ onChange, disabled }: { onChange?: (value: Key) => void; disabled?: Key }) {
  const [value, setValue] = useState<Key>('reading');
  return (
    <>
      <button type="button">before</button>
      <Tabs<Key>
        id="t"
        label="Sections"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        tabs={[
          { value: 'listening', label: 'Listening' },
          { value: 'reading', label: 'Reading', count: 3 },
          { value: 'writing', label: 'Writing', disabled: disabled === 'writing' },
          { value: 'speaking', label: 'Speaking' },
        ]}
      />
      {(['listening', 'reading', 'writing', 'speaking'] as const).map((key) => (
        <TabPanel key={key} tabsId="t" value={key} active={value === key}>
          Panel {key}
        </TabPanel>
      ))}
      <button type="button">after</button>
    </>
  );
}

const tab = (name: RegExp) => screen.getByRole('tab', { name });

describe('Tabs', () => {
  it('exposes tablist semantics with one selected tab', () => {
    render(<Harness />);
    expect(screen.getByRole('tablist', { name: 'Sections' })).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(tab(/Reading/).getAttribute('aria-selected')).toBe('true');
    expect(tab(/Listening/).getAttribute('aria-selected')).toBe('false');
  });

  it('uses a roving tabindex: only the selected tab is a tab stop', () => {
    render(<Harness />);
    expect(tab(/Reading/).tabIndex).toBe(0);
    for (const name of [/Listening/, /Writing/, /Speaking/]) expect(tab(name).tabIndex).toBe(-1);
  });

  it('is entered with Tab on the selected tab and left with one more Tab', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(document.activeElement?.textContent).toBe('before');
    await user.tab();
    expect(document.activeElement).toBe(tab(/Reading/));
    await user.tab();
    // The panel is focusable so keyboard users can reach its content; the other tabs are skipped.
    expect(document.activeElement).toBe(screen.getByRole('tabpanel'));
  });

  it('moves and selects with the arrow keys, wrapping at the ends', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    tab(/Reading/).focus();

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab(/Writing/));
    expect(tab(/Writing/).getAttribute('aria-selected')).toBe('true');
    expect(tab(/Writing/).tabIndex).toBe(0);
    expect(tab(/Reading/).tabIndex).toBe(-1);

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(document.activeElement).toBe(tab(/Listening/));

    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tab(/Speaking/));
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['writing', 'speaking', 'listening', 'speaking']);
  });

  it('jumps to the first and last tab with Home and End', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    tab(/Reading/).focus();
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(tab(/Speaking/));
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(tab(/Listening/));
    expect(tab(/Listening/).getAttribute('aria-selected')).toBe('true');
  });

  it('skips disabled tabs', async () => {
    const user = userEvent.setup();
    render(<Harness disabled="writing" />);
    tab(/Reading/).focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab(/Speaking/));
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(tab(/Reading/));
  });

  it('selects on click and links tabs to their panels', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(tab(/Speaking/));
    expect(tab(/Speaking/).getAttribute('aria-selected')).toBe('true');
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toBe('Panel speaking');
    expect(panel.id).toBe(tab(/Speaking/).getAttribute('aria-controls'));
    expect(panel.getAttribute('aria-labelledby')).toBe(tab(/Speaking/).id);
  });

  it('accepts plain strings and `id` keyed options', () => {
    const onChange = vi.fn();
    render(<Tabs tabs={['one', { id: 'two', label: 'Second' }]} value="one" onChange={onChange} />);
    expect(screen.getByRole('tab', { name: 'one' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Second' })).toBeTruthy();
  });

  it('shows count badges', () => {
    render(<Harness />);
    expect(tab(/Reading/).textContent).toContain('3');
  });
});

describe('Segmented', () => {
  function SegmentedHarness() {
    const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
    return <Segmented label="Mode" value={value} onChange={setValue} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gamma' }]} />;
  }

  it('is a radio group with one checked option', () => {
    render(<SegmentedHarness />);
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Alpha' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Beta' }).getAttribute('aria-checked')).toBe('false');
  });

  it('changes with click and arrow keys', async () => {
    const user = userEvent.setup();
    render(<SegmentedHarness />);
    await user.click(screen.getByRole('radio', { name: 'Gamma' }));
    expect(screen.getByRole('radio', { name: 'Gamma' }).getAttribute('aria-checked')).toBe('true');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Alpha' }).getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Alpha' }));
  });

  it('ignores input when disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Segmented disabled label="Mode" value="a" onChange={onChange} options={['a', 'b']} />);
    await user.click(screen.getByRole('radio', { name: 'b' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

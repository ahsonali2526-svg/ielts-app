import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Badge, BandBadge, Chip, FilterChips, bandTone, formatBand } from '@/ui';

afterEach(cleanup);

type Level = 'all' | 'easy' | 'hard';

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('FilterChips (single)', () => {
  function Single({ onChange }: { onChange?: (value: Level) => void }) {
    const [value, setValue] = useState<Level | null>('all');
    return (
      <FilterChips<Level>
        label="Difficulty"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        options={[{ value: 'all', label: 'All' }, { value: 'easy', label: 'Easy' }, { value: 'hard', label: 'Hard', disabled: true }]}
      />
    );
  }

  it('renders a labelled group of toggle buttons', () => {
    render(<Single />);
    expect(screen.getByRole('group', { name: 'Difficulty' })).toBeTruthy();
    expect(pressed('All')).toBe('true');
    expect(pressed('Easy')).toBe('false');
  });

  it('selects exactly one chip', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Single onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Easy' }));
    expect(pressed('Easy')).toBe('true');
    expect(pressed('All')).toBe('false');
    expect(onChange).toHaveBeenCalledWith('easy');
  });

  it('keeps the selection when the selected chip is pressed again', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Single onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(pressed('All')).toBe('true');
  });

  it('does not select disabled chips', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Single onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Hard' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('works from the keyboard', async () => {
    const user = userEvent.setup();
    render(<Single />);
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Easy' }));
    await user.keyboard('{Enter}');
    expect(pressed('Easy')).toBe('true');
  });
});

describe('FilterChips (multiple)', () => {
  function Multi({ onChange }: { onChange?: (value: string[]) => void }) {
    const [value, setValue] = useState<string[]>(['tfng']);
    return (
      <FilterChips
        multiple
        label="Question types"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        options={['tfng', 'headings', 'gaps']}
      />
    );
  }

  it('adds and removes chips independently', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Multi onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'gaps' }));
    expect(onChange).toHaveBeenLastCalledWith(['tfng', 'gaps']);
    expect(pressed('tfng')).toBe('true');
    expect(pressed('gaps')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'tfng' }));
    expect(onChange).toHaveBeenLastCalledWith(['gaps']);
    expect(pressed('tfng')).toBe('false');

    await user.click(screen.getByRole('button', { name: 'gaps' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

describe('Chip', () => {
  it('is static text without handlers', () => {
    render(<Chip>Reading</Chip>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Reading')).toBeTruthy();
  });

  it('has a labelled remove button', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(
      <Chip onRemove={onRemove} removeLabel="Remove environment">
        environment
      </Chip>,
    );
    await user.click(screen.getByRole('button', { name: 'Remove environment' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('shows a count', () => {
    render(
      <Chip count={12} onClick={() => undefined}>
        Tests
      </Chip>,
    );
    expect(screen.getByRole('button').textContent).toBe('Tests12');
  });
});

describe('bandTone', () => {
  it('maps band ranges to colour families', () => {
    expect(bandTone(0)).toBe('low');
    expect(bandTone(4.5)).toBe('low');
    expect(bandTone(5)).toBe('modest');
    expect(bandTone(5.5)).toBe('modest');
    expect(bandTone(6)).toBe('competent');
    expect(bandTone(6.5)).toBe('competent');
    expect(bandTone(7)).toBe('good');
    expect(bandTone(7.5)).toBe('good');
    expect(bandTone(8)).toBe('expert');
    expect(bandTone(9)).toBe('expert');
  });

  it('treats missing or invalid bands as none', () => {
    expect(bandTone(null)).toBe('none');
    expect(bandTone(undefined)).toBe('none');
    expect(bandTone(Number.NaN)).toBe('none');
  });
});

describe('formatBand', () => {
  it('always shows one decimal place', () => {
    expect(formatBand(7)).toBe('7.0');
    expect(formatBand(6.5)).toBe('6.5');
    expect(formatBand(9)).toBe('9.0');
  });

  it('shows a dash when there is no band', () => {
    expect(formatBand(null)).toBe('–');
    expect(formatBand(undefined)).toBe('–');
  });
});

describe('BandBadge', () => {
  const cases: [number, string, string][] = [
    [4, 'low', 'bg-bad-soft'],
    [5.5, 'modest', 'bg-warn-soft'],
    [6.5, 'competent', 'bg-info-soft'],
    [7, 'good', 'bg-good-soft'],
    [8.5, 'expert', 'from-gold'],
  ];

  it.each(cases)('band %s uses the %s colours', (band, tone, className) => {
    const { container } = render(<BandBadge band={band} />);
    const badge = container.firstElementChild;
    expect(badge?.getAttribute('data-band-tone')).toBe(tone);
    expect(badge?.className).toContain(className);
  });

  it('always prints the number, with "Band" for screen readers', () => {
    const { container } = render(<BandBadge band={6.5} />);
    expect(container.textContent).toBe('Band 6.5');
    expect(container.querySelector('.sr-only')?.textContent).toBe('Band ');
  });

  it('can show the word Band visibly', () => {
    const { container } = render(<BandBadge band={7} showLabel />);
    expect(container.textContent).toBe('Band 7.0');
    expect(container.querySelector('.sr-only')).toBeNull();
  });

  it('shows a neutral dash without a band', () => {
    const { container } = render(<BandBadge band={null} />);
    expect(container.firstElementChild?.getAttribute('data-band-tone')).toBe('none');
    expect(container.textContent).toContain('No band yet');
  });
});

describe('Badge', () => {
  it('renders its tone classes', () => {
    render(<Badge tone="good">Done</Badge>);
    expect(screen.getByText('Done').className).toContain('bg-good-soft');
  });
});

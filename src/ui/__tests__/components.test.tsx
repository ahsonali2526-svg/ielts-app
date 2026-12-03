import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Play } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Accordion,
  Button,
  Card,
  Checkbox,
  Dots,
  ErrorState,
  Feedback,
  IconButton,
  Input,
  Page,
  PageHeader,
  ProgressBar,
  ProgressRing,
  Prose,
  RadioCard,
  RadioCardGroup,
  SearchInput,
  Select,
  SKILL_META,
  SKILLS,
  Slider,
  Stepper,
  Switch,
  Textarea,
} from '@/ui';
import { classifyHref } from '../Prose';
import { placeTooltip } from '../Tooltip';
import { fraction, joinIds, nextEnabledIndex, normaliseOptions } from '../internal';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete document.documentElement.dataset.motion;
});

describe('SKILL_META', () => {
  it('describes all nine skills with a matching scope class and route', () => {
    expect(SKILLS).toHaveLength(9);
    for (const key of SKILLS) {
      const meta = SKILL_META[key];
      expect(meta.scope).toBe(`skill-${key}`);
      expect(meta.route).toBe(`/${key}`);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.blurb.length).toBeGreaterThan(0);
      expect(meta.icon).toBeTruthy();
    }
  });
});

describe('internal helpers', () => {
  it('normalises string, value and id options', () => {
    expect(normaliseOptions<string>(['a', { value: 'b', label: 'Bee', count: 2 }, { id: 'c' }])).toEqual([
      { value: 'a', label: 'a' },
      { value: 'b', label: 'Bee', icon: undefined, count: 2, disabled: undefined },
      { value: 'c', label: 'c', icon: undefined, count: undefined, disabled: undefined },
    ]);
  });

  it('finds the next enabled index in either direction, wrapping', () => {
    const disabled = [false, true, false, true];
    expect(nextEnabledIndex(disabled, 0, 1)).toBe(2);
    expect(nextEnabledIndex(disabled, 2, 1)).toBe(0);
    expect(nextEnabledIndex(disabled, 0, -1)).toBe(2);
    expect(nextEnabledIndex([true, true], 0, 1)).toBe(0);
  });

  it('computes safe fractions', () => {
    expect(fraction(5, 10)).toBe(0.5);
    expect(fraction(15, 10)).toBe(1);
    expect(fraction(-1, 10)).toBe(0);
    expect(fraction(1, 0)).toBe(0);
    expect(fraction(Number.NaN, 10)).toBe(0);
  });

  it('joins ids, skipping empties', () => {
    expect(joinIds('a', undefined, false, 'b')).toBe('a b');
    expect(joinIds(undefined, '')).toBeUndefined();
  });
});

describe('placeTooltip', () => {
  const viewport = { width: 400, height: 300 };
  const tip = { width: 100, height: 30 };

  it('centres above the anchor by default', () => {
    expect(placeTooltip({ left: 150, top: 100, width: 100, height: 40 }, tip, 'top', viewport)).toEqual({ left: 150, top: 62, side: 'top' });
  });

  it('flips below when there is no room above', () => {
    expect(placeTooltip({ left: 150, top: 10, width: 100, height: 40 }, tip, 'top', viewport)).toEqual({ left: 150, top: 58, side: 'bottom' });
  });

  it('clamps to the viewport edges', () => {
    expect(placeTooltip({ left: 0, top: 100, width: 20, height: 20 }, tip, 'top', viewport).left).toBe(8);
    expect(placeTooltip({ left: 390, top: 100, width: 10, height: 20 }, tip, 'bottom', viewport).left).toBe(292);
  });

  it('places beside the anchor and flips sideways', () => {
    expect(placeTooltip({ left: 200, top: 100, width: 40, height: 40 }, tip, 'right', viewport)).toEqual({ left: 248, top: 105, side: 'right' });
    expect(placeTooltip({ left: 340, top: 100, width: 40, height: 40 }, tip, 'right', viewport).side).toBe('left');
  });
});

describe('Button', () => {
  it('is a button of type "button" by default and fires onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Start</Button>);
    const button = screen.getByRole('button', { name: 'Start' });
    expect(button.getAttribute('type')).toBe('button');
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('blocks clicks and reports busy while loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Saving' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders a router link with `to`', () => {
    render(
      <MemoryRouter>
        <Button to="/reading" icon={Play}>
          Practise
        </Button>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Practise' });
    expect(link.getAttribute('href')).toBe('/reading');
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('falls back to a hash link outside a router, and becomes inert when disabled', () => {
    const { rerender } = render(<Button to="/reading">Practise</Button>);
    expect(screen.getByRole('link', { name: 'Practise' }).getAttribute('href')).toBe('#/reading');
    rerender(
      <Button to="/reading" disabled>
        Practise
      </Button>,
    );
    const inert = screen.getByRole('link', { name: 'Practise' });
    expect(inert.getAttribute('aria-disabled')).toBe('true');
    expect(inert.hasAttribute('href')).toBe(false);
  });

  it('adds safe rel to external links opened in a new tab', () => {
    render(
      <>
        <Button href="https://ielts.org" target="_blank">
          Official site
        </Button>
        <Button to="/guide" target="_blank">
          Guide
        </Button>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Official site' }).getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Guide' }).getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('IconButton', () => {
  it('uses its label as the accessible name', () => {
    render(<IconButton label="Play audio" icon={Play} />);
    expect(screen.getByRole('button', { name: 'Play audio' })).toBeTruthy();
  });

  it('shows the label as a tooltip on keyboard focus and hides it on Escape', async () => {
    const user = userEvent.setup();
    render(<IconButton label="Play audio" icon={Play} />);
    await user.tab();
    expect(screen.getByRole('tooltip').textContent).toBe('Play audio');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('Card', () => {
  it('acts as a button when it has onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Card onClick={onClick}>Daily challenge</Card>);
    const card = screen.getByRole('button', { name: 'Daily challenge' });
    expect(card.tabIndex).toBe(0);
    card.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is a link with `to` and a plain element otherwise', () => {
    const { container } = render(
      <>
        <Card to="/reading/ac-t01-p1">Passage</Card>
        <Card as="section">Static</Card>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Passage' }).getAttribute('href')).toBe('#/reading/ac-t01-p1');
    expect(container.querySelector('section')?.getAttribute('role')).toBeNull();
  });
});

describe('Page and PageHeader', () => {
  it('applies the skill scope, width and mobile bottom padding, and sets the title', () => {
    const { container } = render(
      <Page skill="reading" width="narrow" title="Reading">
        content
      </Page>,
    );
    const page = container.firstElementChild;
    expect(page?.className).toContain('skill-reading');
    expect(page?.className).toContain('max-w-3xl');
    expect(page?.className).toContain('pb-28');
    expect(page?.className).toContain('lg:pb-12');
    expect(document.title).toBe('Reading · Cloud Nine IELTS');
  });

  it('renders an h1, a back link and the eyebrow', () => {
    render(<PageHeader title="The story of silk" subtitle="13 questions" eyebrow="Passage 2" back="/reading" backLabel="Reading" />);
    expect(screen.getByRole('heading', { level: 1, name: 'The story of silk' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reading' }).getAttribute('href')).toBe('#/reading');
    expect(screen.getByText('Passage 2')).toBeTruthy();
  });

  it('floats the art beside the title on phones and moves it to its own column from sm up', () => {
    render(<PageHeader title="The story of silk" subtitle="13 questions" art={<svg data-testid="art" />} actions={<Button>Start</Button>} />);
    const art = screen.getByTestId('art').parentElement;
    expect(art?.getAttribute('aria-hidden')).toBe('true');
    // The art comes first in the source so it can float; on wider screens it is ordered last.
    expect(art?.className).toContain('float-right');
    expect(art?.className).toContain('sm:order-last');
    expect(art?.parentElement?.className).toContain('flow-root');
  });

  it('goes back in history when back is true', async () => {
    const user = userEvent.setup();
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    render(<PageHeader title="Detail" back />);
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });
});

describe('form controls', () => {
  it('Switch toggles and exposes its state', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [on, setOn] = useState(false);
      return <Switch label="Sound effects" description="A soft chime." checked={on} onChange={setOn} />;
    }
    render(<Demo />);
    const control = screen.getByRole('switch', { name: 'Sound effects' });
    expect(control.getAttribute('aria-checked')).toBe('false');
    await user.click(control);
    expect(control.getAttribute('aria-checked')).toBe('true');
    await user.click(screen.getByText('Sound effects'));
    expect(control.getAttribute('aria-checked')).toBe('false');
    control.focus();
    await user.keyboard(' ');
    expect(control.getAttribute('aria-checked')).toBe('true');
  });

  it('Checkbox reports booleans and supports the mixed state', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="Environment" indeterminate onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Environment' }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
    await user.click(box);
    expect(onChange.mock.calls[0]?.[0]).toBe(true);
  });

  it('RadioCardGroup selects one card and moves with arrow keys', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [value, setValue] = useState<'academic' | 'general' | null>(null);
      return (
        <RadioCardGroup label="Module" value={value} onChange={setValue}>
          <RadioCard value="academic" title="Academic" description="For university." />
          <RadioCard value="general" title="General Training" />
        </RadioCardGroup>
      );
    }
    render(<Demo />);
    expect(screen.getByRole('radiogroup', { name: 'Module' })).toBeTruthy();
    const academic = screen.getByRole('radio', { name: 'Academic' }) as HTMLInputElement;
    const general = screen.getByRole('radio', { name: 'General Training' }) as HTMLInputElement;
    expect(academic.checked).toBe(false);
    await user.click(screen.getByText('Academic'));
    expect(academic.checked).toBe(true);
    await user.keyboard('{ArrowDown}');
    expect(general.checked).toBe(true);
    expect(academic.checked).toBe(false);
    expect(academic.name).toBe(general.name);
  });

  it('Slider reports numbers and formatted text', () => {
    const onChange = vi.fn();
    render(<Slider label="Target band" value={6.5} onChange={onChange} min={4} max={9} step={0.5} format={(value) => value.toFixed(1)} />);
    const slider = screen.getByRole('slider', { name: 'Target band' });
    expect(slider.getAttribute('aria-valuetext')).toBe('6.5');
    fireEvent.change(slider, { target: { value: '7.5' } });
    expect(onChange).toHaveBeenCalledWith(7.5);
  });

  it('Input links its label, hint and error', () => {
    const { rerender } = render(<Input label="Your name" hint="Used in greetings." />);
    const input = screen.getByLabelText('Your name');
    expect(document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Used in greetings.');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    rerender(<Input label="Your name" hint="Used in greetings." error="Please enter a name" />);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Please enter a name');
  });

  it('Select reports the chosen value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Select label="Accent" options={['British', 'Australian']} defaultValue="British" onValueChange={onValueChange} />);
    await user.selectOptions(screen.getByLabelText('Accent'), 'Australian');
    expect(onValueChange).toHaveBeenCalledWith('Australian');
  });

  it('Textarea counts characters', async () => {
    const user = userEvent.setup();
    render(<Textarea label="Notes" showCount maxLength={50} />);
    await user.type(screen.getByLabelText('Notes'), 'hello');
    expect(screen.getByText('5 / 50')).toBeTruthy();
  });
});

describe('SearchInput', () => {
  it('debounces onSearch but reports every keystroke to onChange', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const onSearch = vi.fn();
    render(<SearchInput onChange={onChange} onSearch={onSearch} debounce={300} />);
    const input = screen.getByRole('textbox', { name: 'Search' });
    fireEvent.change(input, { target: { value: 'me' } });
    fireEvent.change(input, { target: { value: 'met' } });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onSearch).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onSearch).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('met');
  });

  it('searches at once on Enter and clears with the button or Escape', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchInput onSearch={onSearch} debounce={10_000} />);
    const input = screen.getByRole('textbox', { name: 'Search' }) as HTMLInputElement;
    await user.type(input, 'silk{Enter}');
    expect(onSearch).toHaveBeenLastCalledWith('silk');

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input.value).toBe('');
    expect(onSearch).toHaveBeenLastCalledWith('');
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();

    await user.type(input, 'tea{Escape}');
    expect(input.value).toBe('');
  });
});

describe('Accordion', () => {
  const items = [
    { id: 'a', title: 'First', content: 'Alpha body' },
    { id: 'b', title: 'Second', content: 'Beta body' },
  ];

  it('opens one panel at a time in single mode', async () => {
    document.documentElement.dataset.motion = 'reduce';
    const user = userEvent.setup();
    render(<Accordion items={items} defaultOpen="a" />);
    const first = screen.getByRole('button', { name: 'First' });
    const second = screen.getByRole('button', { name: 'Second' });
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'First' }).textContent).toBe('Alpha body');

    await user.click(second);
    expect(second.getAttribute('aria-expanded')).toBe('true');
    expect(first.getAttribute('aria-expanded')).toBe('false');

    await user.click(second);
    expect(second.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps several panels open in multiple mode and reports changes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Accordion items={items} type="multiple" onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole('button', { name: 'First' }));
    await user.click(screen.getByRole('button', { name: 'Second' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(['a', 'b']);
    expect(screen.getByRole('button', { name: 'First' }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('feedback and progress', () => {
  it('Feedback announces its state with a default title', () => {
    render(<Feedback state="correct">Well spotted.</Feedback>);
    const banner = screen.getByRole('status');
    expect(banner.dataset.state).toBe('correct');
    expect(banner.className).toContain('animate-pop');
    expect(banner.className).toContain('bg-good-soft');
    expect(banner.textContent).toContain('Correct!');
  });

  it('Feedback uses the bad tokens for wrong answers', () => {
    render(<Feedback state="wrong" title="Check your spelling" />);
    expect(screen.getByRole('status').className).toContain('bg-bad-soft');
    expect(screen.getByText('Check your spelling')).toBeTruthy();
  });

  it('ErrorState offers retry and a way back', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState error={new Error('Unknown id')} onRetry={onRetry} back="/reading" />);
    expect(screen.getByRole('alert').textContent).toContain('Unknown id');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Go back' }).getAttribute('href')).toBe('#/reading');
  });

  it('ProgressBar and ProgressRing expose their values', () => {
    render(
      <>
        <ProgressBar value={12} max={40} label="Score" />
        <ProgressRing value={150} max={100} label="Goal" />
      </>,
    );
    const bar = screen.getByRole('progressbar', { name: 'Score' });
    expect(bar.getAttribute('aria-valuenow')).toBe('12');
    expect(bar.getAttribute('aria-valuemax')).toBe('40');
    expect(screen.getByRole('progressbar', { name: 'Goal' }).getAttribute('aria-valuenow')).toBe('100');
  });

  it('never writes NaN into aria-valuenow, even for an empty set', () => {
    render(
      <>
        <ProgressBar value={Number.NaN} max={40} label="Broken" />
        <ProgressRing value={0} max={0} label="Empty" />
      </>,
    );
    const bar = screen.getByRole('progressbar', { name: 'Broken' });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    const ring = screen.getByRole('progressbar', { name: 'Empty' });
    expect(ring.getAttribute('aria-valuenow')).toBe('0');
    expect(ring.getAttribute('aria-valuemax')).toBe('0');
  });

  it('Dots and Stepper describe the position', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <>
        <Dots count={5} current={2} noun="Card" />
        <Stepper steps={['Listening', 'Reading', 'Writing']} current={1} onSelect={onSelect} />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Card 3 of 5' })).toBeTruthy();
    const steps = screen.getAllByRole('listitem');
    expect(steps[1]?.getAttribute('aria-current')).toBe('step');
    await user.click(screen.getByRole('button', { name: /Listening/ }));
    expect(onSelect).toHaveBeenCalledWith(0);
  });
});

describe('Prose', () => {
  it('classifies links for a hash-routed, offline app', () => {
    expect(classifyHref('/guide')).toEqual({ kind: 'route', href: '#/guide' });
    expect(classifyHref('#/guide/faq')).toEqual({ kind: 'route', href: '#/guide/faq' });
    expect(classifyHref('#scoring')).toEqual({ kind: 'anchor', id: 'scoring' });
    expect(classifyHref('https://ielts.org')).toEqual({ kind: 'external', href: 'https://ielts.org' });
    expect(classifyHref('//evil.example')).toEqual({ kind: 'none' });
    expect(classifyHref('javascript:alert(1)')).toEqual({ kind: 'none' });
    expect(classifyHref(undefined)).toEqual({ kind: 'none' });
  });

  it('renders markdown inside .prose-c9 with safe links', () => {
    const { container } = render(<Prose md={'## Scoring\n\nSee the [guide](/guide) or the [official site](https://ielts.org).\n\n- one\n- two'} />);
    expect(container.firstElementChild?.className).toContain('prose-c9');
    expect(screen.getByRole('heading', { level: 2, name: 'Scoring' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'guide' }).getAttribute('href')).toBe('#/guide');
    const external = screen.getByRole('link', { name: /official site/ });
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toContain('noopener');
  });

  it('wraps tables in a scrollable region and never runs raw HTML', () => {
    const { container } = render(<Prose md={'| A | B |\n| --- | --- |\n| 1 | 2 |\n\n<script>window.hacked = true</script>\n\n<img src="x" onerror="window.hacked = true">'} />);
    const region = screen.getByRole('region', { name: 'Table' });
    expect(region.className).toContain('overflow-x-auto');
    expect(region.querySelector('table')).not.toBeNull();
    // As a grid or flex item the article must be allowed to shrink, or a wide table widens the whole page.
    expect(container.firstElementChild?.className).toContain('min-w-0');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect((window as unknown as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('renders nothing harmful for empty input', () => {
    const { container } = render(<Prose md={null} />);
    expect(container.firstElementChild?.textContent).toBe('');
  });
});

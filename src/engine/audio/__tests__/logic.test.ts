import { describe, expect, it } from 'vitest';
import { ScriptSession } from '@/lib/speech';
import { accentLabel, accentLang, initialOf, NARRATOR_STYLE, preferredAccent, SPEAKER_SCOPES, speakerStyles, styleFor } from '../logic/speakers';
import { findQuote, locateQuote } from '../logic/quote';
import { buildTimeline, durationLabel, rateFor, remainingLabel, segmentAt, skipTarget, withinSegment } from '../logic/timeline';
import { notesAdvice, PACE_BANDS, PACE_SCALE, paceAngle, paceZoneLabel, ringGeometry, turnZone, zoneLabel, zoneMessage } from '../logic/timing';
import { issueView } from '../logic/recorder';

const SPEAKERS = [
  { id: 'A', name: 'Amara Okafor', role: 'Caller', gender: 'female' as const, accent: 'british' as const },
  { id: 'B', name: 'Dr Callum Reid', role: 'Receptionist', gender: 'male' as const, accent: 'new-zealand' as const },
];

describe('speakers', () => {
  it('takes the initial from the first word that is not a title', () => {
    expect(initialOf('Amara Okafor')).toBe('A');
    expect(initialOf('Dr Callum Reid')).toBe('C');
    expect(initialOf('Prof. Li')).toBe('L');
    expect(initialOf('  ')).toBe('?');
    expect(initialOf('élodie')).toBe('É');
  });

  it('gives each speaker a distinct scope in list order and keeps the first of a duplicated id', () => {
    const styles = speakerStyles([...SPEAKERS, { id: 'A', name: 'Someone else' }]);
    expect(styles.A?.name).toBe('Amara Okafor');
    expect(styles.A?.scope).toBe(SPEAKER_SCOPES[0]);
    expect(styles.B?.scope).toBe(SPEAKER_SCOPES[1]);
    expect(styles.B?.role).toBe('Receptionist');
    expect(styles.B?.index).toBe(1);
  });

  it('falls back for the narrator and for ids the speaker list forgot', () => {
    const styles = speakerStyles(SPEAKERS);
    expect(styleFor(styles, 'narrator')).toBe(NARRATOR_STYLE);
    const ghost = styleFor(styles, 'F');
    expect(ghost.name).toBe('Speaker F');
    expect(ghost.initial).toBe('F');
  });

  it('names accents and their language tags, and maps the setting', () => {
    expect(accentLabel('new-zealand')).toBe('New Zealand');
    expect(accentLabel(null)).toBe('');
    expect(accentLang('australian')).toBe('en-AU');
    expect(accentLang(undefined)).toBe('en-GB');
    expect(preferredAccent('auto')).toBeUndefined();
    expect(preferredAccent('irish')).toBe('irish');
  });
});

describe('findQuote / locateQuote', () => {
  const text = 'Right, so the course is on Tuesdays — from 6:30 until “about” nine, and it costs £85 for the term.';

  it('finds an exact quote and maps it back to the original text', () => {
    const span = findQuote(text, 'it costs £85 for the term');
    expect(span).not.toBeNull();
    expect(text.slice(span?.start, span?.end)).toBe('it costs £85 for the term');
  });

  it('ignores case, curly quotes, dashes and extra spaces', () => {
    const span = findQuote(text, 'the COURSE is on Tuesdays - from 6:30 until "about"  nine');
    expect(text.slice(span?.start, span?.end)).toBe('the course is on Tuesdays — from 6:30 until “about” nine');
  });

  it('falls back to ignoring punctuation and ellipses', () => {
    const span = findQuote(text, '...so the course is on Tuesdays...');
    expect(text.slice(span?.start, span?.end)).toBe('so the course is on Tuesdays');
  });

  it('returns null for missing, empty or tiny quotes', () => {
    expect(findQuote(text, 'Wednesday')).toBeNull();
    expect(findQuote(text, '')).toBeNull();
    expect(findQuote(text, null)).toBeNull();
    expect(findQuote(text, '..')).toBeNull();
  });

  it('locates the first turn that contains the quote, preferring a strict match', () => {
    const turns = [{ text: 'Hello, is that the arts centre?' }, { text: 'Yes. The arts centre, Callum speaking.' }, { text: 'The arts-centre one.' }];
    expect(locateQuote(turns, 'The arts centre, Callum')).toMatchObject({ turn: 1 });
    expect(locateQuote(turns, 'arts centre one')).toMatchObject({ turn: 2 });
    expect(locateQuote(turns, 'nowhere to be seen')).toBeNull();
  });
});

describe('timeline', () => {
  const turns = [
    { speaker: 'A', text: 'Good morning, thanks for calling.' },
    { speaker: 'B', text: 'Hi. I would like to book a place on the pottery course, please.' },
    { speaker: 'A', text: 'Of course.' },
  ];

  it('covers 0..1 in playing order, narrator first, sized by spoken characters', () => {
    const t = buildTimeline(turns, 'You will hear a phone call.');
    expect(t.map((s) => s.index)).toEqual([-1, 0, 1, 2]);
    expect(t[0]?.start).toBe(0);
    expect(t[t.length - 1]?.end).toBeCloseTo(1, 10);
    for (let i = 1; i < t.length; i += 1) expect(t[i]?.start).toBeCloseTo(t[i - 1]?.end ?? -1, 10);
    const long = t.find((s) => s.index === 1);
    const short = t.find((s) => s.index === 2);
    expect((long?.end ?? 0) - (long?.start ?? 0)).toBeGreaterThan((short?.end ?? 0) - (short?.start ?? 0));
  });

  it('lines up with ScriptSession, which counts progress the same way', () => {
    const t = buildTimeline(turns, 'You will hear a phone call.');
    const session = new ScriptSession({ turns, narrator: 'You will hear a phone call.' });
    session.seekTo(1); // no engine: only moves the playhead
    expect(session.progress).toBeCloseTo(t.find((s) => s.index === 1)?.start ?? -1, 10);
    session.destroy();
  });

  it('handles empty scripts and texts without dividing by zero', () => {
    expect(buildTimeline([], null)).toEqual([]);
    const blank = buildTimeline([{ speaker: 'A', text: ' ' }, { speaker: 'B', text: ' ' }]);
    expect(blank.map((s) => [s.start, s.end])).toEqual([
      [0, 0.5],
      [0.5, 1],
    ]);
  });

  it('finds the segment at a position and how far through it we are', () => {
    const t = buildTimeline(turns);
    const second = t[1];
    const mid = ((second?.start ?? 0) + (second?.end ?? 0)) / 2;
    expect(segmentAt(t, mid)?.index).toBe(1);
    expect(segmentAt(t, 1)?.index).toBe(2);
    expect(segmentAt(t, Number.NaN)?.index).toBe(0);
    expect(withinSegment(second, mid)).toBeCloseTo(0.5, 5);
    expect(withinSegment(undefined, 0.5)).toBe(0);
  });

  it('skips like a music player: back restarts a turn once it is under way', () => {
    const t = buildTimeline(turns, 'Intro.');
    const seg = t.find((s) => s.index === 1);
    const early = (seg?.start ?? 0) + 0.0001;
    const late = (seg?.start ?? 0) + ((seg?.end ?? 0) - (seg?.start ?? 0)) * 0.6;
    expect(skipTarget(t, 1, late, -1)).toBe(1);
    expect(skipTarget(t, 1, early, -1)).toBe(0);
    expect(skipTarget(t, 0, 0, -1)).toBe(-1);
    expect(skipTarget(t, -1, 0, -1)).toBe(-1);
    expect(skipTarget(t, 1, early, 1)).toBe(2);
    expect(skipTarget(t, 2, 0.99, 1)).toBeNull();
    expect(skipTarget([], 0, 0, 1)).toBeNull();
  });

  it('labels durations and time left in friendly words', () => {
    expect(durationLabel(30)).toBe('Under a minute');
    expect(durationLabel(382)).toBe('About 6 min');
    expect(durationLabel(Number.NaN)).toBe('Under a minute');
    expect(remainingLabel(380, 0.5)).toBe('About 3 min left');
    expect(remainingLabel(380, 0.9)).toBe('Less than a minute left');
    expect(remainingLabel(380, 0.999)).toBe('Nearly done');
  });

  it('multiplies the speed choice onto the learner’s base rate', () => {
    expect(rateFor(1, '0.8')).toBe(0.8);
    expect(rateFor(0.9, '1.2')).toBe(1.08);
    expect(rateFor(Number.NaN, '1')).toBe(1);
  });
});

describe('timing', () => {
  it('places a turn before, in and past the target zone', () => {
    expect(turnZone(30, 60, 120)).toBe('warm-up');
    expect(turnZone(60, 60, 120)).toBe('in-zone');
    expect(turnZone(120, 60, 120)).toBe('over');
    expect(zoneLabel('in-zone')).toBe('In the zone');
  });

  it('says what to do next in plain words', () => {
    expect(zoneMessage(0, 60, 120)).toBe('Aim to talk for one minute to two minutes.');
    expect(zoneMessage(45, 60, 120)).toBe('0:15 more to reach one minute.');
    expect(zoneMessage(75, 60, 120)).toBe('In the zone. Keep going until two minutes.');
    expect(zoneMessage(130, 60, 120)).toBe('Time is up. The examiner would stop you at two minutes.');
    expect(zoneMessage(5, 10, 25)).toBe('0:05 more to reach 0:10.');
  });

  it('draws the ring from 0 to the maximum, with the zone from the minimum to the end', () => {
    expect(ringGeometry(30, 60, 120)).toEqual({ zoneStart: 180, zoneEnd: 360, progress: 90 });
    expect(ringGeometry(500, 60, 120).progress).toBe(360);
    expect(ringGeometry(Number.NaN, 60, 0)).toEqual({ zoneStart: 360, zoneEnd: 360, progress: 0 });
  });

  it('nudges Part 2 notes towards keywords', () => {
    expect(notesAdvice('')).toEqual({ words: 0, lines: 0, tip: null });
    expect(notesAdvice('Ms Patel, maths\npuzzles, games\nconfidence').tip).toBeNull();
    expect(notesAdvice('My teacher was a very kind woman who always helped us with our homework after school.').tip).toMatch(/keywords/);
    expect(notesAdvice('teacher kind. helped homework. stayed late.').tip).toMatch(/keywords/);
    expect(notesAdvice('Ms Patel maths puzzles games confidence').tip).toMatch(/own line/);
    expect(notesAdvice('a b c\nd e f').words).toBe(6);
  });

  it('maps pace to the dial and keeps the coloured bands contiguous', () => {
    expect(paceAngle(PACE_SCALE.min)).toBe(-90);
    expect(paceAngle(PACE_SCALE.max)).toBe(90);
    expect(paceAngle(130)).toBe(0);
    expect(paceAngle(999)).toBe(90);
    expect(paceAngle(Number.NaN)).toBe(-90);
    expect(PACE_BANDS[0]?.from).toBe(PACE_SCALE.min);
    expect(PACE_BANDS[PACE_BANDS.length - 1]?.to).toBe(PACE_SCALE.max);
    for (let i = 1; i < PACE_BANDS.length; i += 1) expect(PACE_BANDS[i]?.from).toBe(PACE_BANDS[i - 1]?.to);
    expect(PACE_BANDS.find((b) => b.tone === 'good')?.zone).toBe('comfortable');
    expect(paceZoneLabel('very fast')).toBe('Very fast');
  });
});

describe('issueView', () => {
  it('offers a retry only where the learner can fix it on the page', () => {
    expect(issueView('permission-denied').retry).toBe(true);
    expect(issueView('no-microphone').retry).toBe(true);
    expect(issueView('unsupported').retry).toBe(false);
    expect(issueView('blocked-by-policy').retry).toBe(false);
    expect(issueView('insecure-context').retry).toBe(false);
  });

  it('suggests its own tab inside an embedding page and keeps the library message for unknown errors', () => {
    expect(issueView('permission-denied', true).hint).toMatch(/own browser tab/);
    expect(issueView('no-microphone', true).hint).toMatch(/headset/);
    expect(issueView('unknown').body).toBeNull();
  });

  it('never uses em dashes or "simply" in its copy', () => {
    const codes = ['permission-denied', 'no-microphone', 'microphone-busy', 'blocked-by-policy', 'insecure-context', 'unsupported', 'unknown'] as const;
    for (const code of codes) {
      const v = issueView(code);
      const copy = `${v.title} ${v.body ?? ''} ${v.hint ?? ''}`;
      expect(copy).not.toMatch(/—|\bsimply\b|\bjust\b/i);
    }
  });
});

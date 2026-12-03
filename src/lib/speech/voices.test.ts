import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ANDROID_CODES,
  CHROME_ANDROID,
  CHROME_WINDOWS,
  EDGE_WINDOWS,
  fakeVoice,
  FIREFOX_LINUX,
  installSpeech,
  SAFARI_APPLE,
  uninstallSpeech,
  type FakeSynth,
} from './testing';
import {
  assignVoices,
  describeVoice,
  NARRATOR,
  pickVoice,
  voiceAccent,
  voiceGender,
  voiceIdentity,
  type SpeakerLike,
} from './voices';

const online = true;
const named = (voice: SpeechSynthesisVoice | null) => voice?.name ?? null;
const JOKE_VOICES = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Fred|Good News|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Zarvox/;

describe('voice facts', () => {
  it('reads gender from names across vendors', () => {
    const cases: [string, string, 'female' | 'male' | null][] = [
      ['Google UK English Female', 'en-GB', 'female'],
      ['Google UK English Male', 'en-GB', 'male'],
      ['Google US English', 'en-US', 'female'],
      ['Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', 'female'],
      ['Microsoft Ryan Online (Natural) - English (United Kingdom)', 'en-GB', 'male'],
      ['Microsoft Libby Online (Natural) - English (United Kingdom)', 'en-GB', 'female'],
      ['Microsoft David - English (United States)', 'en-US', 'male'],
      ['Microsoft Zira Desktop - English (United States)', 'en-US', 'female'],
      ['Daniel', 'en-GB', 'male'],
      ['Daniel (Enhanced)', 'en-GB', 'male'],
      ['Karen', 'en-AU', 'female'],
      ['Samantha', 'en-US', 'female'],
      ['Moira', 'en-IE', 'female'],
      ['en-gb-x-rjs-local', 'en-GB', 'male'],
      ['en-gb-x-gba-network', 'en-GB', 'female'],
      ['en-au-x-aub-local', 'en-AU', 'male'],
      ['en-us-x-sfg#male_1-local', 'en-US', 'male'],
      ['en-us-x-iom#female_2-local', 'en-US', 'female'],
      ['English United Kingdom', 'en_GB', null],
      ['English (Great Britain)', 'en-GB', null],
    ];
    for (const [name, lang, expected] of cases) expect([name, voiceGender(fakeVoice(name, lang))]).toEqual([name, expected]);
  });

  it('falls back to the voice URI when the name says nothing', () => {
    expect(voiceGender(fakeVoice('Siri', 'en-GB', { uri: 'com.apple.ttsbundle.siri_female_en-GB_compact' }))).toBe('female');
    expect(voiceGender(fakeVoice('Siri', 'en-GB', { uri: 'com.apple.ttsbundle.siri_male_en-GB_compact' }))).toBe('male');
  });

  it('maps language tags to IELTS accents, whatever their spelling', () => {
    expect(voiceAccent(fakeVoice('a', 'en-GB'))).toBe('british');
    expect(voiceAccent(fakeVoice('a', 'en_GB'))).toBe('british');
    expect(voiceAccent(fakeVoice('a', 'en-GB-u-sd-gbsct'))).toBe('british');
    expect(voiceAccent(fakeVoice('a', 'en-AU'))).toBe('australian');
    expect(voiceAccent(fakeVoice('a', 'en_US'))).toBe('american');
    expect(voiceAccent(fakeVoice('a', 'en-CA'))).toBe('canadian');
    expect(voiceAccent(fakeVoice('a', 'en-NZ'))).toBe('new-zealand');
    expect(voiceAccent(fakeVoice('a', 'en-IE'))).toBe('irish');
    expect(voiceAccent(fakeVoice('a', 'en-IN'))).toBeNull();
    expect(voiceAccent(fakeVoice('a', 'fr-FR'))).toBeNull();
  });

  it('treats quality variants of one speaker as the same identity', () => {
    expect(voiceIdentity(fakeVoice('Daniel (Enhanced)', 'en-GB'))).toBe(voiceIdentity(fakeVoice('Daniel', 'en-GB')));
    expect(voiceIdentity(fakeVoice('en-gb-x-rjs-local', 'en-GB'))).toBe(voiceIdentity(fakeVoice('en-gb-x-rjs-network', 'en-GB')));
    expect(voiceIdentity(fakeVoice('Microsoft David Desktop - English (United States)', 'en-US'))).toBe('david');
    expect(voiceIdentity(fakeVoice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'))).toBe('sonia');
    expect(voiceIdentity(fakeVoice('en-us-x-sfg#male_1-local', 'en-US'))).not.toBe(voiceIdentity(fakeVoice('en-us-x-sfg#female_1-local', 'en-US')));
    expect(voiceIdentity(fakeVoice('Eddy (English (UK))', 'en-GB'))).toBe('eddy');
    // eSpeak voices differ only by what is in the brackets.
    expect(voiceIdentity(fakeVoice('English (Great Britain)', 'en-GB'))).not.toBe(voiceIdentity(fakeVoice('English (America)', 'en-US')));
  });

  it('describes a voice for display', () => {
    expect(describeVoice(fakeVoice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', { remote: true }))).toEqual({
      label: 'Sonia',
      accent: 'british',
      lang: 'en-GB',
      gender: 'female',
      quality: 'natural',
      offline: false,
    });
    expect(describeVoice(fakeVoice('Google UK English Female', 'en-GB', { remote: true }))).toMatchObject({ label: 'Google UK English Female', quality: 'good', offline: false });
    expect(describeVoice(fakeVoice('en-gb-x-rjs-local', 'en_GB'))).toMatchObject({ label: 'British voice RJS', lang: 'en-GB', gender: 'male', offline: true });
    expect(describeVoice(fakeVoice('Zarvox', 'en-US')).quality).toBe('poor');
    expect(describeVoice(fakeVoice('English (Great Britain)', 'en-GB', { uri: 'urn:moz-tts:speechd:English?en-GB' })).quality).toBe('poor');
    expect(describeVoice(fakeVoice('Daniel (Enhanced)', 'en-GB')).quality).toBe('natural');
  });
});

describe('pickVoice', () => {
  it('Chrome on Windows: Google voices for British, local voices for American', () => {
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'british', gender: 'female', online }))).toBe('Google UK English Female');
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'british', gender: 'male', online }))).toBe('Google UK English Male');
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'american', gender: 'female', online }))).toBe('Microsoft Zira - English (United States)');
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'american', gender: 'male', online }))).toBe('Microsoft David - English (United States)');
  });

  it('falls back to the nearest accent when the exact one is missing', () => {
    // No Australian voice on this machine: British is closer than American.
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'australian', gender: 'female', online }))).toBe('Google UK English Female');
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'canadian', gender: 'male', online }))).toBe('Microsoft David - English (United States)');
  });

  it('skips remote voices when offline', () => {
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'british', gender: 'female', online: false }))).toBe('Microsoft Zira - English (United States)');
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'british', gender: 'male', online: false }))).toBe('Microsoft David - English (United States)');
  });

  it('Edge: natural online voices for every IELTS accent', () => {
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'british', gender: 'female', online }))).toMatch(/Libby|Sonia/);
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'british', gender: 'male', online }))).toMatch(/Ryan|Thomas/);
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'australian', gender: 'male', online }))).toContain('William');
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'new-zealand', gender: 'female', online }))).toContain('Molly');
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'irish', gender: 'male', online }))).toContain('Connor');
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'canadian', gender: 'female', online }))).toContain('Clara');
    expect(named(pickVoice(EDGE_WINDOWS, { accent: 'american', gender: 'male', online }))).toContain('Guy');
  });

  it('Safari: real voices only, never the joke or robotic ones', () => {
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'british', gender: 'male', online }))).toBe('Daniel');
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'american', gender: 'female', online }))).toBe('Samantha');
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'australian', gender: 'female', online }))).toBe('Karen');
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'irish', gender: 'female', online }))).toBe('Moira');
    // No good British woman: an Irish voice beats a robotic British one.
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'british', gender: 'female', online }))).toBe('Moira');
    // No good American man: a British man beats Fred, Ralph and friends.
    expect(named(pickVoice(SAFARI_APPLE, { accent: 'american', gender: 'male', online }))).toBe('Daniel');
    for (const accent of ['british', 'australian', 'american', 'canadian', 'new-zealand', 'irish'] as const) {
      for (const gender of ['female', 'male'] as const) {
        expect(named(pickVoice(SAFARI_APPLE, { accent, gender, online }))).not.toMatch(JOKE_VOICES);
      }
    }
  });

  it('never returns a voice in another language (Thomas is French on Apple devices)', () => {
    expect(pickVoice(SAFARI_APPLE, { accent: 'british', gender: 'male', online })?.lang).toBe('en-GB');
    expect(pickVoice([fakeVoice('Thomas', 'fr-FR'), fakeVoice('Anna', 'de-DE')], { accent: 'british' })).toBeNull();
    expect(pickVoice([], { accent: 'british' })).toBeNull();
  });

  it('Android: understands underscore language tags and unnamed voices', () => {
    expect(named(pickVoice(CHROME_ANDROID, { accent: 'british', gender: 'female', online }))).toBe('English United Kingdom');
    expect(named(pickVoice(CHROME_ANDROID, { accent: 'australian', gender: 'male', online }))).toBe('English Australia');
    expect(named(pickVoice(CHROME_ANDROID, { accent: 'american', online }))).toBe('English United States');
    // New Zealand is missing: Australian is the nearest.
    expect(named(pickVoice(CHROME_ANDROID, { accent: 'new-zealand', online }))).toBe('English Australia');
  });

  it('Android voice codes: picks by gender, prefers the local copy when offline', () => {
    expect(named(pickVoice(ANDROID_CODES, { accent: 'british', gender: 'male', online }))).toMatch(/^en-gb-x-rjs/);
    expect(named(pickVoice(ANDROID_CODES, { accent: 'british', gender: 'female', online }))).toMatch(/^en-gb-x-gba/);
    expect(named(pickVoice(ANDROID_CODES, { accent: 'australian', gender: 'male', online }))).toBe('en-au-x-aub-local');
    expect(named(pickVoice(ANDROID_CODES, { accent: 'british', gender: 'male', online: false }))).toBe('en-gb-x-rjs-local');
  });

  it('Firefox on Linux: takes what there is', () => {
    expect(named(pickVoice(FIREFOX_LINUX, { accent: 'british', gender: 'female', online }))).toBe('English (Great Britain)');
    expect(named(pickVoice(FIREFOX_LINUX, { accent: 'canadian', gender: 'male', online }))).toBe('English (America)');
  });

  it('puts gender before accent, so "the man" never sounds like a woman', () => {
    const voices = [fakeVoice('Karen', 'en-AU'), fakeVoice('Daniel', 'en-GB')];
    expect(named(pickVoice(voices, { accent: 'australian', gender: 'male' }))).toBe('Daniel');
    expect(named(pickVoice(voices, { accent: 'british', gender: 'female' }))).toBe('Karen');
  });

  it('leans British when nothing is asked for', () => {
    expect(named(pickVoice(CHROME_WINDOWS, { online }))).toBe('Google UK English Female');
    expect(named(pickVoice(SAFARI_APPLE, { online }))).toBe('Daniel');
  });

  it('prefers enhanced and premium versions of a voice', () => {
    const voices = [fakeVoice('Daniel', 'en-GB'), fakeVoice('Daniel (Enhanced)', 'en-GB'), fakeVoice('Serena (Premium)', 'en-GB')];
    expect(named(pickVoice(voices, { accent: 'british', gender: 'male' }))).toBe('Daniel (Enhanced)');
    expect(named(pickVoice(voices, { accent: 'british', gender: 'female' }))).toBe('Serena (Premium)');
  });

  it('steers away from avoided voices but keeps the gender right', () => {
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'british', gender: 'female', online, avoid: ['Google UK English Female'] }))).toBe(
      'Microsoft Zira - English (United States)',
    );
    // Every woman is avoided: share one of them rather than give a woman a man's voice.
    const all = ['Google UK English Female', 'Google US English', 'zira'];
    expect(named(pickVoice(CHROME_WINDOWS, { accent: 'british', gender: 'female', online, avoid: all }))).toBe('Google UK English Female');
  });
});

describe('assignVoices', () => {
  const part3: SpeakerLike[] = [
    { id: 'A', gender: 'female', accent: 'british' },
    { id: 'B', gender: 'male', accent: 'british' },
    { id: 'C', gender: 'female', accent: 'australian' },
  ];

  const distinct = (result: Record<string, { voice: SpeechSynthesisVoice | null }>, ids: string[]) =>
    new Set(ids.map((id) => (result[id]?.voice ? voiceIdentity(result[id].voice) : 'none'))).size === ids.length;

  it('Edge: every speaker gets their own natural voice of the right gender and accent', () => {
    const result = assignVoices(part3, EDGE_WINDOWS);
    expect(named(result.A?.voice ?? null)).toMatch(/Libby|Sonia/);
    expect(named(result.B?.voice ?? null)).toMatch(/Ryan|Thomas/);
    expect(named(result.C?.voice ?? null)).toContain('Natasha');
    expect(distinct(result, ['A', 'B', 'C', NARRATOR])).toBe(true);
    for (const id of ['A', 'B', 'C']) expect(result[id]).toMatchObject({ pitch: 1, rate: 1, shared: false });
    expect(result[NARRATOR]?.voice?.lang).toBe('en-GB');
    expect(result[NARRATOR]?.shared).toBe(false);
  });

  it('Chrome on Windows: two British women still get two different women', () => {
    const result = assignVoices(
      [
        { id: 'A', gender: 'female', accent: 'british' },
        { id: 'B', gender: 'female', accent: 'british' },
        { id: 'C', gender: 'male', accent: 'british' },
      ],
      CHROME_WINDOWS,
    );
    expect(named(result.A?.voice ?? null)).toBe('Google UK English Female');
    expect(voiceGender(result.B?.voice as SpeechSynthesisVoice)).toBe('female');
    expect(named(result.C?.voice ?? null)).toBe('Google UK English Male');
    expect(distinct(result, ['A', 'B', 'C'])).toBe(true);
  });

  it('gives the exact match to the speaker who needs it, whatever the order', () => {
    // Listed first, the American would take the only British woman's voice as a fallback if we were greedy.
    const voices = [fakeVoice('Kate', 'en-GB'), fakeVoice('Karen', 'en-AU')];
    const result = assignVoices(
      [
        { id: 'A', gender: 'female', accent: 'american' },
        { id: 'B', gender: 'female', accent: 'british' },
      ],
      voices,
    );
    expect(named(result.B?.voice ?? null)).toBe('Kate');
    expect(named(result.A?.voice ?? null)).toBe('Karen');
  });

  it('Safari: two men get Daniel and another real voice, not a robot', () => {
    const result = assignVoices(
      [
        { id: 'A', gender: 'male', accent: 'british' },
        { id: 'B', gender: 'male', accent: 'british' },
      ],
      SAFARI_APPLE,
    );
    expect(named(result.A?.voice ?? null)).toBe('Daniel');
    expect(named(result.B?.voice ?? null)).toBe('Rishi');
    expect(result.A?.shared).toBe(false);
    expect(named(result[NARRATOR]?.voice ?? null)).not.toMatch(JOKE_VOICES);
  });

  it('Android: unnamed voices are told apart by country, and the man is pitched lower', () => {
    const result = assignVoices(
      [
        { id: 'A', gender: 'female', accent: 'british' },
        { id: 'B', gender: 'male', accent: 'british' },
      ],
      CHROME_ANDROID,
    );
    expect(named(result.A?.voice ?? null)).toBe('English United Kingdom');
    expect(named(result.B?.voice ?? null)).toBe('English Australia');
    expect(result.A?.pitch).toBe(1);
    expect(result.B?.pitch).toBeLessThan(1);
  });

  it('shares a voice when it must, and makes the sharers sound different', () => {
    const result = assignVoices(
      [
        { id: 'A', gender: 'female', accent: 'british' },
        { id: 'B', gender: 'male', accent: 'british' },
        { id: 'C', gender: 'female', accent: 'american' },
      ],
      FIREFOX_LINUX,
    );
    expect(named(result.A?.voice ?? null)).toBe('English (Great Britain)');
    expect(named(result.C?.voice ?? null)).toBe('English (America)');
    expect(named(result.B?.voice ?? null)).toBe('English (Great Britain)');
    expect(result.A?.shared).toBe(true);
    expect(result.B?.shared).toBe(true);
    expect(result.C?.shared).toBe(false);
    expect(Math.abs((result.A?.pitch ?? 0) - (result.B?.pitch ?? 0))).toBeGreaterThanOrEqual(0.2);
    expect(result.A?.rate).not.toBe(result.B?.rate);
  });

  it('never crosses gender while a voice of the right gender exists', () => {
    const voices = [fakeVoice('Daniel', 'en-GB'), fakeVoice('Samantha', 'en-US')];
    const result = assignVoices(
      [
        { id: 'A', gender: 'female', accent: 'british' },
        { id: 'B', gender: 'female', accent: 'british' },
      ],
      voices,
    );
    expect(named(result.A?.voice ?? null)).toBe('Samantha');
    expect(named(result.B?.voice ?? null)).toBe('Samantha');
    expect(result.B?.shared).toBe(true);
    expect(result.B?.pitch).toBeGreaterThan(result.A?.pitch ?? 9);
    // The narrator has no gender, so Daniel is free for them.
    expect(named(result[NARRATOR]?.voice ?? null)).toBe('Daniel');
  });

  it('uses a wrong-gender voice only as a last resort, with the pitch shifted', () => {
    const result = assignVoices([{ id: 'A', gender: 'female', accent: 'british' }], [fakeVoice('Daniel', 'en-GB')]);
    expect(named(result.A?.voice ?? null)).toBe('Daniel');
    expect(result.A?.pitch).toBeGreaterThan(1.2);
    const other = assignVoices([{ id: 'A', gender: 'male', accent: 'british' }], [fakeVoice('Karen', 'en-AU')]);
    expect(other.A?.pitch).toBeLessThan(0.8);
  });

  it('with no voices at all, still separates speakers by pitch and pace', () => {
    const result = assignVoices(part3, []);
    expect(result.A?.voice).toBeNull();
    expect(result.B?.voice).toBeNull();
    const sounds = ['A', 'B', 'C'].map((id) => `${result[id]?.pitch}/${result[id]?.rate}`);
    expect(new Set(sounds).size).toBe(3);
    expect(result.B?.pitch).toBeLessThan(result.A?.pitch ?? 0);
    for (const id of ['A', 'B', 'C']) expect(result[id]?.shared).toBe(true);
    expect(result[NARRATOR]).toMatchObject({ voice: null, pitch: 1 });
    for (const id of ['A', 'B', 'C']) {
      expect(result[id]?.pitch).toBeGreaterThanOrEqual(0.5);
      expect(result[id]?.pitch).toBeLessThanOrEqual(1.6);
    }
  });

  it('lets the learner override the scripted accents', () => {
    const result = assignVoices(part3, EDGE_WINDOWS, 'american');
    for (const id of ['A', 'B', 'C']) expect(result[id]?.voice?.lang).toBe('en-US');
    expect(distinct(result, ['A', 'B', 'C'])).toBe(true);
    // All three American natural voices are taken, so the narrator gets the nearest spare one.
    expect(result[NARRATOR]?.voice?.lang).toMatch(/^en-(US|CA)$/);
  });

  it('is deterministic and ignores duplicate speaker ids', () => {
    const first = assignVoices([...part3, part3[0] as SpeakerLike], EDGE_WINDOWS);
    const second = assignVoices(part3, EDGE_WINDOWS);
    expect(Object.keys(first).sort()).toEqual(['A', 'B', 'C', NARRATOR]);
    expect(first).toEqual(second);
  });

  it('handles six speakers on a machine with few voices without throwing', () => {
    const six: SpeakerLike[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, i) => ({ id, gender: i % 2 ? 'male' : 'female', accent: 'british' }));
    const result = assignVoices(six, CHROME_WINDOWS);
    for (const s of six) {
      expect(result[s.id]?.voice).not.toBeNull();
      expect(voiceGender(result[s.id]?.voice as SpeechSynthesisVoice)).toBe(s.gender);
    }
    // Three women, three female voices; three men, three male voices: nobody has to share.
    expect(distinct(result, six.map((s) => s.id))).toBe(true);
  });
});

describe('loadVoices', () => {
  let synth: FakeSynth;
  let mod: typeof import('./voices');

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    synth = installSpeech();
    mod = await import('./voices');
  });

  afterEach(() => {
    vi.useRealTimers();
    uninstallSpeech();
  });

  it('returns English voices straight away when the engine already has them', async () => {
    synth.voices = CHROME_WINDOWS;
    const voices = await mod.loadVoices();
    expect(voices).toHaveLength(6);
    expect(voices.every((v) => v.lang.startsWith('en'))).toBe(true);
    expect(await mod.loadVoices({ allLanguages: true })).toHaveLength(CHROME_WINDOWS.length);
  });

  it('waits for voiceschanged when the list starts empty (Chrome)', async () => {
    const pending = mod.loadVoices();
    let resolved = false;
    void pending.then(() => {
      resolved = true;
    });
    await vi.advanceTimersByTimeAsync(50);
    expect(resolved).toBe(false);
    synth.setVoices(EDGE_WINDOWS);
    await vi.advanceTimersByTimeAsync(150);
    expect(resolved).toBe(true);
    expect((await pending).length).toBe(EDGE_WINDOWS.length - 1);
  });

  it('polls when the event never fires (Android)', async () => {
    const pending = mod.loadVoices();
    await vi.advanceTimersByTimeAsync(500);
    synth.setVoices(CHROME_ANDROID, false);
    await vi.advanceTimersByTimeAsync(200);
    expect((await pending).map((v) => v.name)).toContain('English United Kingdom');
  });

  it('gives up after the timeout with an empty list, and tries again next time', async () => {
    const pending = mod.loadVoices({ timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1200);
    expect(await pending).toEqual([]);
    synth.setVoices(SAFARI_APPLE, false);
    expect((await mod.loadVoices()).length).toBeGreaterThan(5);
  });

  it('caches the list, refreshes on demand and follows voiceschanged', async () => {
    synth.voices = CHROME_WINDOWS;
    await mod.loadVoices();
    synth.setVoices(EDGE_WINDOWS, false); // silent change: the cache still answers
    expect(await mod.loadVoices()).toHaveLength(6);
    expect((await mod.loadVoices({ refresh: true })).length).toBe(EDGE_WINDOWS.length - 1);

    const seen: number[] = [];
    const off = mod.onVoicesChanged((voices) => seen.push(voices.length));
    synth.setVoices(CHROME_ANDROID);
    expect(seen).toEqual([5]);
    expect(mod.getVoicesNow()).toHaveLength(5);
    off();
    synth.setVoices(CHROME_WINDOWS);
    expect(seen).toEqual([5]);
  });

  it('removes duplicate entries', async () => {
    synth.voices = [...ANDROID_CODES, ...ANDROID_CODES];
    expect(await mod.loadVoices({ allLanguages: true })).toHaveLength(ANDROID_CODES.length);
  });

  it('resolves with an empty list when speech is unsupported or the engine throws', async () => {
    synth.getVoices = () => {
      throw new Error('blocked');
    };
    const pending = mod.loadVoices({ timeoutMs: 300 });
    await vi.advanceTimersByTimeAsync(500);
    expect(await pending).toEqual([]);

    uninstallSpeech();
    expect(await mod.loadVoices()).toEqual([]);
    expect(mod.getVoicesNow()).toEqual([]);
    expect(mod.onVoicesChanged(() => {})).toBeTypeOf('function');
  });
});

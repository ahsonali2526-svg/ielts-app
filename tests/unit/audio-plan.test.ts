// @vitest-environment node
/**
 * The recorded-audio plan (scripts/audio): voice choice per speaker, keys that the app finds again, and examiner
 * lines that cover everything the Speaking screens say aloud.
 */
import { describe, expect, it } from 'vitest';
import { buildInterview } from '@/features/speaking/logic/interview';
import { cueSubject as realCueSubject, lowerFirst as realLowerFirst } from '@/features/speaking/logic/topics';
import type { CueCard, SpeakingPart1 } from '@/content';
import { findRecordedPhrase, findRecordedScript, type AudioManifest } from '@/lib/speech/recorded';
import { assignScriptVoices, pool, VOICE_CHOICES, type Catalogue } from '../../scripts/audio/mapping';
import { buildPlan, readContent, type Plan } from '../../scripts/audio/plan';
import { cueSubject, examinerLines, lowerFirst, SOUND_CHECK_TEXT } from '../../scripts/audio/phrases';
import { RETAKES, speakable } from '../../scripts/audio/speakable';
import catalogueJson from '../../scripts/audio/voices.json';
import { SOUND_CHECK_TEXT as APP_SOUND_CHECK } from '@/engine/audio/parts/SoundCheck';

const catalogue = catalogueJson as Catalogue;
const content = readContent();
const plan = buildPlan({ catalogue, ...content, bitrate: 24 });

/** The manifest synth.py would write, with made-up lengths. */
function manifestOf(p: Plan): AudioManifest {
  const clip = (id: string) => [`${id}.ogg`, 1000] as const;
  return {
    v: 1,
    base: p.manifest.base,
    voices: p.manifest.voices as AudioManifest['voices'],
    scripts: Object.fromEntries(Object.entries(p.manifest.scripts).map(([k, s]) => [k, { voices: s.voices, clips: s.clips.map(clip) }])),
    phrases: Object.fromEntries(Object.entries(p.manifest.phrases).map(([k, id]) => [k, clip(id)])),
  };
}
const manifest = manifestOf(plan);

describe('voice choice', () => {
  it('gives every speaker of a script its own voice of the right gender, and the narrator another', () => {
    expect(content.listening.length).toBeGreaterThan(50);
    for (const set of content.listening) {
      const voices = assignScriptVoices(catalogue, set.id, set.speakers, true);
      const speakerVoices = set.speakers.map((s) => voices[s.id]);
      expect(new Set(speakerVoices).size, set.id).toBe(set.speakers.length);
      expect(speakerVoices, set.id).not.toContain(voices.narrator);
      for (const s of set.speakers) {
        const v = catalogue.voices[voices[s.id] ?? ''];
        expect(v?.gender, `${set.id} ${s.id}`).toBe(s.gender);
        // The script's own accent whenever the catalogue has a free voice for it.
        if (s.accent && pool(catalogue, s.accent, s.gender ?? 'female').length >= set.speakers.filter((o) => o.accent === s.accent && o.gender === s.gender).length) {
          expect(v?.accent, `${set.id} ${s.id}`).toBe(s.accent);
        }
      }
    }
  });

  it('is stable and prefers the nearest accent when there is no voice for one', () => {
    const speakers = [
      { id: 'A', gender: 'female', accent: 'australian' },
      { id: 'B', gender: 'male', accent: 'new-zealand' },
      { id: 'C', gender: 'male', accent: 'canadian' },
    ];
    const a = assignScriptVoices(catalogue, 'x', speakers, false);
    expect(assignScriptVoices(catalogue, 'x', speakers, false)).toEqual(a);
    expect(catalogue.voices[a.A ?? '']?.accent).toBe('british'); // no Australian woman in the catalogue
    expect(catalogue.voices[a.B ?? '']?.accent).toBe('australian'); // New Zealand man: Australian is nearest
    expect(catalogue.voices[a.C ?? '']?.accent).toBe('canadian');
    expect(a.narrator).toBeUndefined();
  });

  it('uses a voice picked by hand where it exists and fits, and the rotation otherwise', () => {
    for (const [scriptId, picks] of Object.entries(VOICE_CHOICES)) {
      const set = content.listening.find((l) => l.id === scriptId);
      expect(set, scriptId).toBeDefined();
      const voices = assignScriptVoices(catalogue, scriptId, set?.speakers ?? [], true);
      for (const [speaker, voice] of Object.entries(picks)) expect(voices[speaker], `${scriptId} ${speaker}`).toBe(voice);
    }
    const male = [{ id: 'B', gender: 'male', accent: 'canadian' }];
    expect(catalogue.voices[assignScriptVoices(catalogue, 'ls-t15-p4', [{ id: 'A', gender: 'male' }], false).A ?? '']?.gender).toBe('male');
    expect(assignScriptVoices(catalogue, 'ls-t13-p1', male, false).B).toBe('vctk-p316');
  });

  it('only uses models with a recorded licence', () => {
    for (const v of Object.values(catalogue.voices)) {
      const model = catalogue.models[v.model];
      expect(model?.licence, v.model).toMatch(/^(CC BY 4\.0|CC BY-SA 4\.0|CC0|Public domain)$/);
    }
  });
});

describe('plan keys', () => {
  it('finds every listening script again the way the player looks it up', () => {
    for (const set of content.listening) {
      const recorded = findRecordedScript(manifest, { scenario: set.scenario, speakers: set.speakers, script: set.script });
      expect(recorded, set.id).not.toBeNull();
      expect(recorded?.clips.length).toBe(set.script.length + (set.scenario?.trim() ? 1 : 0));
      expect(recorded?.clips[0]?.url).toMatch(/^audio\/c\/[0-9a-f]{16}\.ogg$/);
      expect(recorded?.voices.A?.accent).toBeTruthy();
    }
  });

  it('does not match a script whose words changed', () => {
    const set = content.listening[0];
    if (!set) throw new Error('no listening content');
    const changed = set.script.map((t, i) => (i === 0 ? { ...t, text: `${t.text} Extra.` } : t));
    expect(findRecordedScript(manifest, { scenario: set.scenario, speakers: set.speakers, script: changed })).toBeNull();
  });

  it('shares one clip between identical lines and lists every clip once', () => {
    const ids = plan.clips.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const used = new Set([...Object.values(plan.manifest.scripts).flatMap((s) => s.clips), ...Object.values(plan.manifest.phrases)]);
    expect(used.size).toBe(ids.length);
  });
});

describe('examiner lines', () => {
  const topics = content.part1 as unknown as SpeakingPart1[];
  const cards = content.cards as unknown as CueCard[];

  it('copies the Speaking helpers exactly', () => {
    for (const t of topics) expect(lowerFirst(t.topic)).toBe(realLowerFirst(t.topic));
    for (const c of cards) expect(cueSubject(c.title)).toBe(realCueSubject(c.title));
    expect(SOUND_CHECK_TEXT).toBe(APP_SOUND_CHECK);
  });

  it('covers every line of the speaking simulator, for every topic, card and time of day', () => {
    expect(topics.length).toBeGreaterThan(5);
    const missing: string[] = [];
    topics.forEach((topic, i) => {
      const other = topics[(i + 1) % topics.length];
      if (!other) return;
      for (const hour of [9, 14, 20]) {
        const card = cards[i % cards.length] ?? null;
        const steps = buildInterview({ part1: [topic.id, other.id], perTopic: [99, 99], cueId: card?.id ?? null, seed: 1 }, [topic, other], card, hour);
        for (const step of steps) if (!findRecordedPhrase(manifest, step.say)) missing.push(step.say);
      }
    });
    cards.forEach((card) => {
      const steps = buildInterview({ part1: [], perTopic: [], cueId: card.id, seed: 1 }, [], card, 9);
      for (const step of steps) if (!findRecordedPhrase(manifest, step.say)) missing.push(step.say);
    });
    expect(missing).toEqual([]);
  });

  it('covers the single questions, the mock follow-ups and the cue card read-out', () => {
    const lines = [
      ...topics.flatMap((t) => t.questions.map((q) => q.q)),
      ...cards.flatMap((c) => [...c.followUps, c.followUps.join(' '), ...c.part3.map((q) => q.q), `${c.title.replace(/[\s.!?]*$/, '.')} You should say: ${c.bullets.join(', ')}.`]),
      APP_SOUND_CHECK,
    ].filter((l) => l.trim());
    const missing = lines.filter((l) => !findRecordedPhrase(manifest, l));
    expect(missing).toEqual([]);
    expect(examinerLines(topics, cards).length).toBeGreaterThan(lines.length / 2);
  });
});

describe('speakable', () => {
  it('reads money and years the British way', () => {
    expect(speakable('It costs £12.50 or £46, not £1,200.')).toBe('It costs 12 pounds 50 or 46 pounds, not 1,200 pounds.');
    expect(speakable('Only £1 and £0.50 and $3.05.')).toBe('Only 1 pound and 50 p and 3 dollars 5.');
    expect(speakable('Built in 1884, closed in 1905, rebuilt in 1900 and again in 2015.')).toBe('Built in 18 84, closed in 19 oh 5, rebuilt in 19 hundred and again in 20 15.');
    expect(speakable('In 2005 at 10:40, 1,700 people and 15.25 metres; room 1999b.')).toBe('In 2005 at 10:40, 1,700 people and 15.25 metres; room 1999b.');
    expect(speakable('In the 1990s, B1999 and 1999.')).toBe('In the 19 nineties, B1999 and 19 99.');
  });

  it('says decades as words, not "fifty z"', () => {
    expect(speakable('In the 1850s and the 1900s, and again in the 2000s.')).toBe('In the 18 fifties and the 19 hundreds, and again in the two thousands.');
    expect(speakable("Back in the 70s, the '60s and the early 1020s; people in their 20s.")).toBe('Back in the seventies, the sixties and the early 10 twenties; people in their twenties.');
    expect(speakable('From 100s of shops, 850s and 00s.')).toBe('From 100s of shops, 850s and 00s.');
  });

  it('splits number words so "sixty-five" is not heard as "six to five"', () => {
    expect(speakable("It's forty-five pounds for people over sixty-five, and a ninety-minute nap. Twenty-one!")).toBe(
      "It's forty five pounds for people over sixty five, and a ninety minute nap. Twenty one!",
    );
    expect(speakable('A well-known, twenty-something pre-war plan.')).toBe('A well-known, twenty something pre-war plan.');
  });

  it('keeps a spelled name in one sentence, with "dot" set off so the A before it is the letter', () => {
    // As separate sentences ("D. E. V."), Piper clipped the start of each letter: the audio check heard D as E or V.
    expect(speakable('Is that R, I, D, G, W, E, L, L?')).toBe('Is that R, I, D, G, W, E, L, L?');
    expect(speakable("It's marisa dot t, that's M, A, R, I, S, A dot T, at hilltopmail dot com.")).toBe(
      "It's marisa dot t, that's M, A, R, I, S, A, dot, T, at hilltopmail dot com.",
    );
    expect(speakable("It's B, A, 2, 7, R, M. Score 3 dot 5.")).toBe("It's B, A, 2, 7, R, M. Score 3 dot 5.");
  });

  it('says a spelled V with a longer v, so it is not heard as B', () => {
    expect(speakable("It's D, E, V, E, R, E, double L.")).toBe("It's D, E,[[vvˈiː,]] E, R, E, double L.");
    expect(speakable('Q, V, I, S, T. Got it.')).toBe('Q,[[vvˈiː,]] I, S, T. Got it.');
    expect(speakable('Henry V, I think. Is it A, V or C? V, A, T.')).toBe('Henry V, I think. Is it A, V or C? V, A, T.');
  });

  it('voices the lines in RETAKES again without changing a word', () => {
    for (const [phrase, take] of RETAKES) {
      const said = speakable(`So ${phrase} and more.`);
      expect(said.length - said.trimEnd().length).toBe(take);
      expect(said.trimEnd().endsWith(' and more.')).toBe(true);
    }
    expect(speakable('Nothing to take again.')).toBe('Nothing to take again.');
  });

  it('leaves lists and short letter pairs alone', () => {
    expect(speakable('Choose A, B or C. Questions 1, 2, 3 and 4. A W, H in them. I was in coach C, I think.')).toBe(
      'Choose A, B or C. Questions 1, 2, 3 and 4. A W, H in them. I was in coach C, I think.',
    );
  });

  it('says a time on the hour as people do, not "nine zero zero"', () => {
    expect(speakable('Open from 9:00 until 3:30.')).toBe("Open from 9 o'clock until 3:30.");
    expect(speakable('From 9:00 am to 1:00 p.m., and 7:00 to 9:00pm.')).toBe("From 9 am to 1 p.m., and 7 o'clock to 9pm.");
    expect(speakable('The last train is at 13:00, the first at 0:00, and 10:05 is fine.')).toBe('The last train is at 13 hundred, the first at 0 hundred, and 10:05 is fine.');
  });
});

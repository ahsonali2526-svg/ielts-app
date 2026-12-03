import { describe, expect, it } from 'vitest';
import type { VocabDeck } from '@/content';
import environment from '@/content/data/vocab/topic-environment.json';
import family from '@/content/data/vocab/topic-family.json';
import academic from '@/content/data/vocab/academic-01.json';
import { adjectiveForms, blankTerm, findTerm, nounForms, shortDefinition, verbForms } from './inflect';

const decks = [environment, family, academic] as unknown as VocabDeck[];

describe('word forms', () => {
  it('builds regular verb forms with the spelling rules', () => {
    expect(verbForms('vary')).toEqual(expect.arrayContaining(['varies', 'varied', 'varying']));
    expect(verbForms('remove')).toEqual(expect.arrayContaining(['removes', 'removed', 'removing']));
    expect(verbForms('stop')).toEqual(expect.arrayContaining(['stopped', 'stopping']));
    expect(verbForms('travel')).toEqual(expect.arrayContaining(['travelled', 'travelling']));
    expect(verbForms('tie')).toContain('tying');
    expect(verbForms('agree')).toContain('agreeing');
  });

  it('knows irregular verbs, including prefixed ones', () => {
    expect(verbForms('make')).toContain('made');
    expect(verbForms('undertake')).toEqual(expect.arrayContaining(['undertook', 'undertaken']));
    expect(verbForms('withdraw')).toEqual(expect.arrayContaining(['withdrew', 'withdrawn']));
    expect(verbForms('mislead')).toContain('misled');
  });

  it('builds plurals and possessives', () => {
    expect(nounForms('authority')).toContain('authorities');
    expect(nounForms('box')).toContain('boxes');
    expect(nounForms('analysis')).toContain('analyses');
    expect(nounForms('criterion')).toContain('criteria');
    expect(nounForms('child')).toContain('children');
    expect(nounForms('spokesperson')).toContain('spokespeople');
    expect(nounForms('country')).toContain("country's");
  });

  it('builds comparatives', () => {
    expect(adjectiveForms('big')).toEqual(expect.arrayContaining(['bigger', 'biggest']));
    expect(adjectiveForms('happy')).toContain('happier');
    expect(adjectiveForms('wide')).toContain('wider');
  });
});

describe('findTerm', () => {
  it('finds inflected and capitalised forms on word boundaries', () => {
    expect(findTerm('identify', 'verb', 'The report identifies three main reasons.')?.text).toBe('identifies');
    expect(findTerm('remove', 'verb', 'Removing trade barriers can lower prices.')?.text).toBe('Removing');
    expect(findTerm('category', 'noun', 'It divides spending into five categories.')?.text).toBe('categories');
    expect(findTerm('undertake', 'verb', 'The authorities undertook a detailed study.')?.text).toBe('undertook');
    // Not inside a longer word.
    expect(findTerm('act', 'verb', 'The factory closed.')).toBeNull();
  });

  it('handles phrasal verbs, idioms and placeholders', () => {
    expect(findTerm('do up', 'phrasal verb', 'They buy old houses and do them up themselves.')?.text).toBe('do them up');
    expect(findTerm('carry out', 'phrasal verb', 'The study was carried out over three years.')?.text).toBe('carried out');
    expect(findTerm("make someone's day", 'idiom', 'Honestly, it really made my day.')?.text).toBe('made my day');
    expect(findTerm('keep your fingers crossed', 'idiom', "I'm keeping my fingers crossed that they call.")?.text).toBe('keeping my fingers crossed');
    expect(findTerm('take sth for granted', 'phrase', 'People take a constant supply of electricity for granted.')?.text).toBe('take a constant supply of electricity for granted');
    expect(findTerm('single parent', 'noun', 'Single-parent households grew.')?.text).toBe('Single-parent');
  });

  it('returns null when the term is not there', () => {
    expect(findTerm('make progress', 'phrase', 'Most children make rapid progress in reading.')).toBeNull();
    expect(findTerm('', 'noun', 'Anything')).toBeNull();
  });

  it('blanks the found form', () => {
    expect(blankTerm('waste', 'noun', 'Food waste made up a third of all household waste.')).toEqual({ prompt: 'Food ____ made up a third of all household waste.', answer: 'waste' });
    expect(blankTerm('x', 'noun', 'Already has a ____ gap.')).toBeNull();
  });

  it('finds the term in nearly every real example sentence', () => {
    let total = 0;
    let found = 0;
    for (const deck of decks) {
      for (const item of deck.items) {
        total += 1;
        if (findTerm(item.term, item.pos, item.example)) found += 1;
      }
    }
    expect(total).toBeGreaterThan(150);
    expect(found / total).toBeGreaterThan(0.95);
  });
});

describe('shortDefinition', () => {
  it('keeps short definitions and cuts long ones at a clause break', () => {
    expect(shortDefinition('small pieces of rubbish')).toBe('small pieces of rubbish');
    const long = "the gradual rise in the temperature of the Earth's air and oceans, caused mainly by gases released when people burn coal, oil and gas";
    expect(shortDefinition(long)).toBe("the gradual rise in the temperature of the Earth's air and oceans");
  });

  it('falls back to a word boundary with an ellipsis', () => {
    const long = 'a very long definition without any clause breaks that goes on and on until it is far too long for a tile';
    const out = shortDefinition(long, 60);
    expect(out.length).toBeLessThanOrEqual(60);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

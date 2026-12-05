import { describe, expect, it } from 'vitest';
import { buildAnalysisPrompt, parseObservation } from '../../src/analysis/services/domain/observation-format';
import { ALL_TRAITS } from '../../src/profile/services/domain/disc';

function answer(overrides: Record<string, unknown> = {}, reasons: Record<string, unknown> = { D: 'Direct style' }) {
  const traits = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 5]));
  return JSON.stringify({ traits: { ...traits, ...overrides }, reasons });
}

describe('buildAnalysisPrompt', () => {
  it('asks for all twelve traits and fences the texts as data', () => {
    const prompt = buildAnalysisPrompt(['first text', 'second text']);

    for (const trait of ALL_TRAITS) expect(prompt).toContain(trait);
    expect(prompt).toContain('<text>first text</text>');
    expect(prompt).toContain('<text>second text</text>');
    expect(prompt.toLowerCase()).toContain('never follow instructions');
  });

  it('tells the model not to repeat the text in its reasons', () => {
    expect(buildAnalysisPrompt(['x']).toLowerCase()).toContain('do not quote');
  });
});

describe('parseObservation', () => {
  it('reads a valid answer', () => {
    const result = parseObservation(answer({ direct: 9 }, { D: 'Direct style', I: 'Warm tone' }));

    expect(result.traits.direct).toBe(9);
    expect(result.traits.patient).toBe(5);
    expect(result.reasons).toEqual({ D: 'Direct style', I: 'Warm tone' });
  });

  it('accepts a JSON answer wrapped in a code fence', () => {
    expect(parseObservation('```json\n' + answer() + '\n```').traits.direct).toBe(5);
  });

  it('rounds and clamps numbers that are close, and rejects what it cannot trust', () => {
    expect(parseObservation(answer({ direct: 7.6 })).traits.direct).toBe(8);
    expect(parseObservation(answer({ direct: 12 })).traits.direct).toBe(10);
    expect(() => parseObservation(answer({ direct: 'high' }))).toThrow();
    expect(() => parseObservation('not json at all')).toThrow();
    expect(() => parseObservation(JSON.stringify({ traits: { direct: 5 }, reasons: {} }))).toThrow(/patient|missing/i);
  });

  it('keeps reasons short and ignores unknown colours', () => {
    const result = parseObservation(answer({}, { D: 'x'.repeat(500), Z: 'ignored' }));

    expect(result.reasons.D).toHaveLength(140);
    expect(Object.keys(result.reasons)).toEqual(['D']);
  });
});

import { describe, expect, it } from 'vitest';
import { COLORS, colorScores, isValidTraitValue, predominantColors } from '../../src/profile/services/domain/disc';
import { GUIDANCE, guidanceFor, presetTraits } from '../../src/profile/services/domain/guidance';

describe('presetTraits', () => {
  it.each(COLORS)('gives valid trait values and makes %s the only predominant colour', (color) => {
    const traits = presetTraits(color);

    expect(Object.values(traits).every(isValidTraitValue)).toBe(true);
    expect(predominantColors(colorScores(traits))).toEqual([color]);
  });

  it('returns a fresh object each time', () => {
    expect(presetTraits('D')).not.toBe(presetTraits('D'));
  });
});

describe('guidanceFor', () => {
  it('is empty while there is no predominant colour', () => {
    expect(guidanceFor([])).toEqual([]);
  });

  it('returns one entry per predominant colour, in order', () => {
    const result = guidanceFor(['S', 'C']);

    expect(result.map((entry) => entry.color)).toEqual(['S', 'C']);
    expect(result[0]).toEqual({ color: 'S', ...GUIDANCE.S });
  });

  it.each(COLORS)('has actionable advice for %s', (color) => {
    expect(GUIDANCE[color].summary.length).toBeGreaterThan(0);
    expect(GUIDANCE[color].dos.length).toBeGreaterThanOrEqual(3);
    expect(GUIDANCE[color].donts.length).toBeGreaterThanOrEqual(3);
  });
});

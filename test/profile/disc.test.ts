import { describe, expect, it } from 'vitest';
import {
  COLORS,
  TRAITS_BY_COLOR,
  colorScore,
  colorScores,
  emptyTraits,
  predominantColors,
} from '../../src/profile/services/domain/disc';

describe('DISC model', () => {
  it('has four colours with three MVP traits each', () => {
    expect(COLORS).toEqual(['D', 'I', 'S', 'C']);
    for (const color of COLORS) {
      expect(TRAITS_BY_COLOR[color]).toHaveLength(3);
    }
  });

  it('scores a colour as the average of its traits times 10', () => {
    const traits = { ...emptyTraits(), direct: 9, decisive: 9, resultsOriented: 9 };
    expect(colorScore(traits, 'D')).toBe(90);
  });

  it('rounds the colour score to an integer', () => {
    const traits = { ...emptyTraits(), patient: 9, collaborative: 9, consistent: 8 };
    expect(colorScore(traits, 'S')).toBe(87);
  });

  it('scores all four colours', () => {
    const traits = { ...emptyTraits(), analytical: 10, precise: 10, systematic: 10 };
    expect(colorScores(traits)).toEqual({ D: 0, I: 0, S: 0, C: 100 });
  });
});

describe('predominant colours', () => {
  it('returns the single highest colour', () => {
    expect(predominantColors({ D: 20, I: 40, S: 87, C: 52 })).toEqual(['S']);
  });

  it('also returns colours less than 10 points below the highest', () => {
    expect(predominantColors({ D: 82, I: 76, S: 30, C: 40 })).toEqual(['D', 'I']);
  });

  it('does not include a colour exactly 10 points below', () => {
    expect(predominantColors({ D: 80, I: 70, S: 10, C: 10 })).toEqual(['D']);
  });

  it('orders by score, ties broken in D, I, S, C order', () => {
    expect(predominantColors({ D: 50, I: 50, S: 50, C: 50 })).toEqual(['D', 'I', 'S', 'C']);
  });
});

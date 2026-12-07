import { describe, expect, it } from 'vitest';
import {
  ALL_TRAITS,
  COLORS,
  MAX_TRAIT_POINTS,
  MIN_TRAIT_POINTS,
  TOTAL_POINTS,
  TRAITS_BY_COLOR,
  type TraitScores,
  balancedTraits,
  colorScore,
  colorScores,
  emptyTraits,
  fitToTotal,
  isValidTraitValue,
  pointsFromObservation,
  aboveAverageColors,
  predominantColors,
  totalPoints,
} from '../../src/profile/services/domain/disc';

function raw(value: number, overrides: Partial<TraitScores> = {}): TraitScores {
  return { ...(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, value])) as TraitScores), ...overrides };
}

function isValidProfile(traits: TraitScores): boolean {
  return ALL_TRAITS.every((trait) => isValidTraitValue(traits[trait])) && totalPoints(traits) === TOTAL_POINTS;
}

describe('DISC model', () => {
  it('has four colours with three MVP traits each', () => {
    expect(COLORS).toEqual(['D', 'I', 'S', 'C']);
    for (const color of COLORS) {
      expect(TRAITS_BY_COLOR[color]).toHaveLength(3);
    }
  });

  it('shares 200 points among twelve traits of 1 to 33 points: about half of what they could hold', () => {
    expect([MIN_TRAIT_POINTS, MAX_TRAIT_POINTS, TOTAL_POINTS]).toEqual([1, 33, 200]);
    expect(ALL_TRAITS).toHaveLength(12);
  });

  it('scores a colour as the sum of its three traits', () => {
    const traits = { ...emptyTraits(), direct: 30, decisive: 20, resultsOriented: 10 };
    expect(colorScore(traits, 'D')).toBe(60);
  });

  it('scores all four colours', () => {
    const traits = { ...emptyTraits(), analytical: 33, precise: 33, systematic: 33 };
    expect(colorScores(traits)).toEqual({ D: 0, I: 0, S: 0, C: 99 });
  });
});

describe('balancedTraits', () => {
  it('puts every colour in the middle, at 50', () => {
    const balanced = balancedTraits();

    expect(isValidProfile(balanced)).toBe(true);
    expect(colorScores(balanced)).toEqual({ D: 50, I: 50, S: 50, C: 50 });
  });
});

describe('fitToTotal', () => {
  it('leaves valid points as they are', () => {
    const points = { ...balancedTraits(), direct: 20, decisive: 14 };

    expect(fitToTotal(points)).toEqual(points);
  });

  it('shifts any numbers to a profile that adds up to 200, in range, whole numbers', () => {
    for (const values of [raw(0), raw(100), raw(5, { direct: 500 }), raw(-40, { patient: 7 }), raw(16.4, { direct: 3.1 })]) {
      const points = fitToTotal(values);
      expect(isValidProfile(points)).toBe(true);
    }
  });

  it('keeps the order of the traits when it shifts them', () => {
    const points = fitToTotal({ ...raw(10), direct: 30, patient: 2 });

    expect(points.direct).toBeGreaterThan(points.decisive);
    expect(points.patient).toBeLessThan(points.decisive);
  });
});

describe('pointsFromObservation', () => {
  it('reads an observation with no signal as the balanced profile, however high or low it is', () => {
    expect(pointsFromObservation(raw(0))).toEqual(balancedTraits());
    expect(pointsFromObservation(raw(10))).toEqual(balancedTraits());
    expect(pointsFromObservation(raw(6))).toEqual(balancedTraits());
  });

  it('cannot make someone high in all four colours: a lone strong trait lifts only its colour', () => {
    const points = pointsFromObservation(raw(0, { direct: 10 }));

    expect(isValidProfile(points)).toBe(true);
    expect(points.direct).toBe(MAX_TRAIT_POINTS);
    expect(colorScore(points, 'D')).toBeGreaterThan(50);
    for (const color of ['I', 'S', 'C'] as const) expect(colorScore(points, color)).toBeLessThan(50);
  });

  it('lets one colour lead without the others being tied to it, trait by trait', () => {
    // A strong Dominance trait while the other two Dominance traits are weak.
    const points = pointsFromObservation(raw(5, { direct: 10, decisive: 1, resultsOriented: 1 }));

    expect(isValidProfile(points)).toBe(true);
    expect(points.direct).toBeGreaterThan(points.decisive);
  });

  it('allows three colours above the middle when one is clearly low', () => {
    const points = pointsFromObservation(raw(7, { patient: 0, collaborative: 0, consistent: 0 }));
    const scores = colorScores(points);

    expect(scores.S).toBeLessThan(50);
    expect([scores.D, scores.I, scores.C].every((score) => score > 50)).toBe(true);
  });
});

describe('predominant colours', () => {
  it('is the single highest colour, however small its lead over colours that are not close', () => {
    expect(predominantColors({ D: 20, I: 40, S: 87, C: 53 })).toEqual(['S']);
    expect(predominantColors({ D: 51, I: 50, S: 50, C: 49 })).toEqual(['D']);
  });

  it('also includes colours over the average that are less than 10 points below the highest', () => {
    expect(predominantColors({ D: 82, I: 76, S: 30, C: 12 })).toEqual(['D', 'I']);
    expect(predominantColors({ D: 60, I: 55, S: 52, C: 33 })).toEqual(['D', 'I', 'S']);
  });

  it('does not include a colour exactly 10 points below', () => {
    expect(predominantColors({ D: 80, I: 70, S: 30, C: 20 })).toEqual(['D']);
  });

  it('never includes a colour at or under the average, however close it is to the highest', () => {
    expect(predominantColors({ D: 52, I: 50, S: 50, C: 48 })).toEqual(['D']);
  });

  it('lists tied colours in D, I, S, C order', () => {
    expect(predominantColors({ D: 40, I: 70, S: 20, C: 70 })).toEqual(['I', 'C']);
  });

  it('orders by score, highest first', () => {
    expect(predominantColors({ D: 60, I: 66, S: 20, C: 54 })).toEqual(['I', 'D']);
  });

  it('is empty when every colour is at the average', () => {
    expect(predominantColors({ D: 50, I: 50, S: 50, C: 50 })).toEqual([]);
  });
});

describe('above average colours', () => {
  it('lists the colours over the average that are not predominant, highest first', () => {
    expect(aboveAverageColors({ D: 82, I: 55, S: 30, C: 33 })).toEqual(['I']);
    expect(aboveAverageColors({ D: 82, I: 54, S: 34, C: 30 })).toEqual(['I']);
    expect(aboveAverageColors({ D: 70, I: 52, S: 24, C: 54 })).toEqual(['C', 'I']);
  });

  it('is empty for a balanced profile and for one with a single colour over the average', () => {
    expect(aboveAverageColors({ D: 50, I: 50, S: 50, C: 50 })).toEqual([]);
    expect(aboveAverageColors({ D: 80, I: 40, S: 40, C: 40 })).toEqual([]);
  });

  it('never repeats a predominant colour', () => {
    expect(aboveAverageColors({ D: 70, I: 66, S: 34, C: 30 })).toEqual([]);
  });
});

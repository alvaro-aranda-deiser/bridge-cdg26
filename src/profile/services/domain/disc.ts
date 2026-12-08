import { MAX_TRAIT_POINTS, MIN_TRAIT_POINTS, TOTAL_POINTS } from '../../../../shared/contracts/profile/points';

/** DISC model: colours, the traits that make them up, and how scores are derived. Pure code. */

export const COLORS = ['D', 'I', 'S', 'C'] as const;
export type DiscColor = (typeof COLORS)[number];

/** MVP traits per colour. A colour score is the sum of its traits. */
export const TRAITS_BY_COLOR = {
  D: ['direct', 'decisive', 'resultsOriented'],
  I: ['enthusiastic', 'sociable', 'persuasive'],
  S: ['patient', 'collaborative', 'consistent'],
  C: ['analytical', 'precise', 'systematic'],
} as const;

export type TraitKey = (typeof TRAITS_BY_COLOR)[DiscColor][number];
export type TraitScores = Record<TraitKey, number>;
export type ColorScores = Record<DiscColor, number>;

export const ALL_TRAITS: readonly TraitKey[] = COLORS.flatMap((color) => TRAITS_BY_COLOR[color]);

/**
 * Every profile shares the same {@link TOTAL_POINTS} among its twelve traits, each between {@link MIN_TRAIT_POINTS}
 * and {@link MAX_TRAIT_POINTS}. See `shared/contracts/profile/points.ts`.
 */
export { MAX_TRAIT_POINTS, MIN_TRAIT_POINTS, TOTAL_POINTS };

/** What the AI answers per trait: how strongly the texts show it, 0 to 10. Converted to points afterwards. */
export const MIN_OBSERVED_VALUE = 0;
export const MAX_OBSERVED_VALUE = 10;

/** A colour at this score is neither high nor low: the four scores average it, since they add up to the total. */
export const AVERAGE_SCORE = TOTAL_POINTS / 4;

/** A colour over the average and within fewer points than this of the highest one is also predominant. */
export const PREDOMINANT_MARGIN = 10;

/** All zeros: "nothing known yet". Not a valid set of points; a profile with data always adds up to the total. */
export function emptyTraits(): TraitScores {
  return Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 0])) as TraitScores;
}

export function isTraitKey(value: string): value is TraitKey {
  return (ALL_TRAITS as readonly string[]).includes(value);
}

export function isValidTraitValue(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_TRAIT_POINTS && value <= MAX_TRAIT_POINTS;
}

export function isValidObservedValue(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_OBSERVED_VALUE && value <= MAX_OBSERVED_VALUE;
}

export function totalPoints(traits: TraitScores): number {
  return ALL_TRAITS.reduce((sum, trait) => sum + traits[trait], 0);
}

/** Order in which leftover points are handed out on ties: the first trait of every colour, then the second... */
const INTERLEAVED: readonly TraitKey[] = [0, 1, 2].flatMap((index) => COLORS.map((color) => TRAITS_BY_COLOR[color][index]!));

/**
 * Turns any twelve numbers into valid points: it shifts them all by the same amount, never letting a trait leave
 * its range, until they add up to the total, then rounds to whole points keeping that total. The differences
 * between traits are kept as far as the ranges allow. A value that is not a finite number counts as 0, and the search for the shift is as wide as the values need. Pure code.
 */
export function fitToTotal(input: TraitScores): TraitScores {
  const values = Object.fromEntries(
    ALL_TRAITS.map((trait) => [trait, Number.isFinite(input[trait]) ? input[trait] : 0]),
  ) as TraitScores;
  const clamp = (value: number) => Math.min(MAX_TRAIT_POINTS, Math.max(MIN_TRAIT_POINTS, value));
  const sumWith = (shift: number) => ALL_TRAITS.reduce((sum, trait) => sum + clamp(values[trait] + shift), 0);

  // Any shift beyond the largest value plus the range saturates every trait, so the answer is inside this.
  const reach = Math.max(...ALL_TRAITS.map((trait) => Math.abs(values[trait]))) + MAX_TRAIT_POINTS;
  let low = -reach;
  let high = reach;
  for (let step = 0; step < 100; step += 1) {
    const middle = (low + high) / 2;
    if (sumWith(middle) < TOTAL_POINTS) low = middle;
    else high = middle;
  }
  const shift = (low + high) / 2;

  const exact = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, clamp(values[trait] + shift)])) as TraitScores;
  const points = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, Math.floor(exact[trait] + 1e-9)])) as TraitScores;
  let missing = TOTAL_POINTS - totalPoints(points);
  const byRemainder = [...INTERLEAVED].sort(
    (a, b) => exact[b] - Math.floor(exact[b] + 1e-9) - (exact[a] - Math.floor(exact[a] + 1e-9)) || INTERLEAVED.indexOf(a) - INTERLEAVED.indexOf(b),
  );
  for (const trait of byRemainder) {
    if (missing <= 0) break;
    if (points[trait] < MAX_TRAIT_POINTS) {
      points[trait] += 1;
      missing -= 1;
    }
  }
  return points;
}

/** The middle profile: every colour at 50 (17, 17 and 16 points). What nothing in particular stands out looks like. */
export function balancedTraits(): TraitScores {
  return fitToTotal(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 0])) as TraitScores);
}

/** What the AI saw (0 to 10 per trait) as points: each step of the AI's scale is 3.3 points. */
export function pointsFromObservation(observed: TraitScores): TraitScores {
  const scale = MAX_TRAIT_POINTS / MAX_OBSERVED_VALUE;
  return fitToTotal(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, observed[trait] * scale])) as TraitScores);
}

/** Score of a colour: the sum of its three traits, from 3 to 99. */
export function colorScore(traits: TraitScores, color: DiscColor): number {
  return TRAITS_BY_COLOR[color].reduce((total, key) => total + traits[key], 0);
}

export function colorScores(traits: TraitScores): ColorScores {
  return {
    D: colorScore(traits, 'D'),
    I: colorScore(traits, 'I'),
    S: colorScore(traits, 'S'),
    C: colorScore(traits, 'C'),
  };
}

/**
 * The highest colour plus any other colour over the average within {@link PREDOMINANT_MARGIN} points of it, best
 * first. Empty when no colour is over the average: a balanced profile has no predominant style.
 */
export function predominantColors(scores: ColorScores): DiscColor[] {
  const highest = Math.max(...COLORS.map((color) => scores[color]));
  if (highest <= AVERAGE_SCORE) return [];
  return COLORS.filter((color) => scores[color] > AVERAGE_SCORE && highest - scores[color] < PREDOMINANT_MARGIN).sort(
    (a, b) => scores[b] - scores[a] || COLORS.indexOf(a) - COLORS.indexOf(b),
  );
}

/** Colours over the average that are not predominant, highest first. */
export function aboveAverageColors(scores: ColorScores): DiscColor[] {
  const predominant = predominantColors(scores);
  return COLORS.filter((color) => scores[color] > AVERAGE_SCORE && !predominant.includes(color)).sort(
    (a, b) => scores[b] - scores[a] || COLORS.indexOf(a) - COLORS.indexOf(b),
  );
}

const COLOR_WORDS: Record<string, DiscColor> = {
  d: 'D',
  dominance: 'D',
  dominant: 'D',
  i: 'I',
  influence: 'I',
  influential: 'I',
  s: 'S',
  steadiness: 'S',
  steady: 'S',
  c: 'C',
  conscientiousness: 'C',
  conscientious: 'C',
};

/** Reads a colour from a letter or an English name ("D", "dominance", "Steady"), as people and agents write it. */
export function parseDiscColor(word: string): DiscColor | undefined {
  return COLOR_WORDS[word.trim().toLowerCase()];
}

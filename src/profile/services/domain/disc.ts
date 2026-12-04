/** DISC model: colours, the traits that make them up, and how scores are derived. Pure code. */

export const COLORS = ['D', 'I', 'S', 'C'] as const;
export type DiscColor = (typeof COLORS)[number];

/** MVP traits per colour. A colour score is the average of its traits. */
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

export const MIN_TRAIT_VALUE = 0;
export const MAX_TRAIT_VALUE = 10;

/** A colour within fewer points than this of the highest one is also predominant. */
export const PREDOMINANT_MARGIN = 10;

export function emptyTraits(): TraitScores {
  return Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 0])) as TraitScores;
}

export function isTraitKey(value: string): value is TraitKey {
  return (ALL_TRAITS as readonly string[]).includes(value);
}

export function isValidTraitValue(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_TRAIT_VALUE && value <= MAX_TRAIT_VALUE;
}

/** Score of a colour from 0 to 100: the average of its traits (0–10) times 10, rounded. */
export function colorScore(traits: TraitScores, color: DiscColor): number {
  const keys = TRAITS_BY_COLOR[color];
  const sum = keys.reduce((total, key) => total + traits[key], 0);
  return Math.round((sum / keys.length) * 10);
}

export function colorScores(traits: TraitScores): ColorScores {
  return {
    D: colorScore(traits, 'D'),
    I: colorScore(traits, 'I'),
    S: colorScore(traits, 'S'),
    C: colorScore(traits, 'C'),
  };
}

/** The highest colour plus any other within {@link PREDOMINANT_MARGIN} points, best first. */
export function predominantColors(scores: ColorScores): DiscColor[] {
  const highest = Math.max(...COLORS.map((color) => scores[color]));
  return COLORS.filter((color) => highest - scores[color] < PREDOMINANT_MARGIN).sort(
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

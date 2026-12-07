import { type DiscColor, type TraitScores, ALL_TRAITS, fitToTotal } from './disc';

/** What the AI estimated from a batch of texts: every trait 0–10 (how strongly the texts show it), plus a short reason per colour. */
export interface AiObservation {
  readonly traits: TraitScores;
  readonly reasons: Partial<Record<DiscColor, string>>;
}

/**
 * Weighted average of what the profile says now and what new texts show, both already in points, each weighted by
 * how many texts stand behind it, back to whole points that add up to the total. With no prior weight the
 * observation is taken as is. Pure code.
 */
export function blendPoints(current: TraitScores, priorWeight: number, observed: TraitScores, newTexts: number): TraitScores {
  if (priorWeight <= 0) return observed;
  const blended = Object.fromEntries(
    ALL_TRAITS.map((trait) => [trait, (current[trait] * priorWeight + observed[trait] * newTexts) / (priorWeight + newTexts)]),
  ) as TraitScores;
  return fitToTotal(blended);
}

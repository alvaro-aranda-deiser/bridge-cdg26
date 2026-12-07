import { MAX_TRAIT_VALUE, MIN_TRAIT_VALUE, type DiscColor, type TraitScores } from './disc';

/** What the AI estimated from a batch of texts: every trait 0–10, plus a short reason per colour. */
export interface AiObservation {
  readonly traits: TraitScores;
  readonly reasons: Partial<Record<DiscColor, string>>;
}

/**
 * Weighted average of what the profile says now and what new texts show, each weighted by how many texts
 * stand behind it. With no prior weight the observation is taken as is. Pure code.
 */
export function blendTrait(current: number, priorWeight: number, observed: number, newTexts: number): number {
  if (priorWeight <= 0) return clamp(Math.round(observed));
  const blended = (current * priorWeight + observed * newTexts) / (priorWeight + newTexts);
  return clamp(Math.round(blended));
}

function clamp(value: number): number {
  return Math.min(MAX_TRAIT_VALUE, Math.max(MIN_TRAIT_VALUE, value));
}

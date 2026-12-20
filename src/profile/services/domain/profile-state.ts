/** Profile lifecycle: NO_DATA → LEARNING → STABLE. Pure code. */
import { ALL_TRAITS, type TraitScores } from './disc';
import type { ProfileMode } from './profile';

export type ProfileState = 'NO_DATA' | 'LEARNING' | 'STABLE';

/** Minimum texts before the AI fixes a profile. Provisional: to be validated with real data. */
export const MIN_TEXTS_TO_TUNE = 3;

/** Minimum texts before a profile becomes stable and the AI stops changing it. Provisional: to be validated with real data. */
export const MIN_TEXTS_TO_STABILISE = 10;

export interface StateInput {
  readonly textsRead: number;
  readonly mode: ProfileMode;
  readonly traits: TraitScores;
}

/**
 * An automatic profile follows the texts read. A manual one has data as soon as some trait is set, and the texts
 * read before it went manual do not count: they are kept aside, not used.
 */
export function deriveState({ textsRead, mode, traits }: StateInput): ProfileState {
  if (mode === 'MANUAL') return ALL_TRAITS.some((trait) => traits[trait] > 0) ? 'LEARNING' : 'NO_DATA';
  if (textsRead >= MIN_TEXTS_TO_STABILISE) return 'STABLE';
  if (textsRead >= MIN_TEXTS_TO_TUNE) return 'LEARNING';
  return 'NO_DATA';
}

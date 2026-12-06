/** Profile lifecycle: NO_DATA → LEARNING → STABLE. Pure code. */

export type ProfileState = 'NO_DATA' | 'LEARNING' | 'STABLE';

/** Minimum texts before the AI fixes a profile. Lowered for demos (was 10); to be validated with real data. */
export const MIN_TEXTS_TO_TUNE = 3;

/** Minimum texts before a profile becomes stable and the AI stops changing it. Lowered for demos (was 40). */
export const MIN_TEXTS_TO_STABILISE = 10;

export interface StateInput {
  readonly textsRead: number;
  readonly manuallyAdjusted: boolean;
}

/** A manual adjustment is always kept, but on its own it only moves a profile to LEARNING. */
export function deriveState({ textsRead, manuallyAdjusted }: StateInput): ProfileState {
  if (textsRead >= MIN_TEXTS_TO_STABILISE) return 'STABLE';
  if (manuallyAdjusted || textsRead >= MIN_TEXTS_TO_TUNE) return 'LEARNING';
  return 'NO_DATA';
}

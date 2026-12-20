import { describe, expect, it } from 'vitest';
import { emptyTraits } from '../../src/profile/services/domain/disc';
import {
  MIN_TEXTS_TO_STABILISE,
  MIN_TEXTS_TO_TUNE,
  deriveState,
} from '../../src/profile/services/domain/profile-state';

const NONE = emptyTraits();
const SOME = { ...emptyTraits(), direct: 5 };

describe('deriveState', () => {
  it('is NO_DATA for an automatic profile with too few texts', () => {
    expect(deriveState({ textsRead: 0, mode: 'AUTOMATIC', traits: NONE })).toBe('NO_DATA');
    expect(deriveState({ textsRead: MIN_TEXTS_TO_TUNE - 1, mode: 'AUTOMATIC', traits: NONE })).toBe('NO_DATA');
  });

  it('is LEARNING from the minimum number of texts to tune', () => {
    expect(deriveState({ textsRead: MIN_TEXTS_TO_TUNE, mode: 'AUTOMATIC', traits: SOME })).toBe('LEARNING');
  });

  it('is STABLE from the minimum number of texts to stabilise', () => {
    expect(deriveState({ textsRead: MIN_TEXTS_TO_STABILISE, mode: 'AUTOMATIC', traits: SOME })).toBe('STABLE');
  });

  it('has data in manual mode as soon as a trait is set, whatever the texts read before', () => {
    expect(deriveState({ textsRead: 0, mode: 'MANUAL', traits: SOME })).toBe('LEARNING');
    expect(deriveState({ textsRead: MIN_TEXTS_TO_STABILISE, mode: 'MANUAL', traits: SOME })).toBe('LEARNING');
  });

  it('has no data in manual mode while every trait is zero, even if texts were read before', () => {
    expect(deriveState({ textsRead: MIN_TEXTS_TO_STABILISE, mode: 'MANUAL', traits: NONE })).toBe('NO_DATA');
  });

  it('uses the current thresholds: learning from 3 texts, stable from 10', () => {
    expect(MIN_TEXTS_TO_TUNE).toBe(3);
    expect(MIN_TEXTS_TO_STABILISE).toBe(10);
  });
});

import { describe, expect, it } from 'vitest';
import {
  MIN_TEXTS_TO_STABILISE,
  MIN_TEXTS_TO_TUNE,
  deriveState,
} from '../../src/profile/services/domain/profile-state';

describe('deriveState', () => {
  it('is NO_DATA with no manual adjustment and too few texts', () => {
    expect(deriveState({ textsRead: 0, manuallyAdjusted: false })).toBe('NO_DATA');
    expect(deriveState({ textsRead: MIN_TEXTS_TO_TUNE - 1, manuallyAdjusted: false })).toBe('NO_DATA');
  });

  it('is LEARNING after a manual adjustment, whatever the number of texts', () => {
    expect(deriveState({ textsRead: 0, manuallyAdjusted: true })).toBe('LEARNING');
  });

  it('is LEARNING from the minimum number of texts to tune', () => {
    expect(deriveState({ textsRead: MIN_TEXTS_TO_TUNE, manuallyAdjusted: false })).toBe('LEARNING');
  });

  it('is STABLE from the minimum number of texts to stabilise', () => {
    expect(deriveState({ textsRead: MIN_TEXTS_TO_STABILISE, manuallyAdjusted: false })).toBe('STABLE');
    expect(deriveState({ textsRead: MIN_TEXTS_TO_STABILISE, manuallyAdjusted: true })).toBe('STABLE');
  });

  it('uses the demo thresholds: learning from 3 texts, stable from 10', () => {
    expect(MIN_TEXTS_TO_TUNE).toBe(3);
    expect(MIN_TEXTS_TO_STABILISE).toBe(10);
  });
});

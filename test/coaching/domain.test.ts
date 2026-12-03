import { describe, expect, it } from 'vitest';
import { COLORS } from '../../src/profile/services/domain/disc';
import { RECEIVER_ADVICE } from '../../src/coaching/services/domain/receiver-advice';
import { STYLE_MATRIX, styleFit } from '../../src/coaching/services/domain/style-matrix';
import { SUGGESTION_TYPES } from '../../src/coaching/services/domain/suggestion-type';

describe('suggestion types', () => {
  it('are a closed set of five', () => {
    expect(SUGGESTION_TYPES).toEqual(['STRUCTURE', 'TONE', 'LENGTH', 'DETAIL', 'CALL_TO_ACTION']);
  });

  it.each(COLORS)('every type has advice for a %s receiver', (color) => {
    for (const type of SUGGESTION_TYPES) {
      expect(RECEIVER_ADVICE[color][type].length).toBeGreaterThan(0);
    }
  });
});

describe('style matrix', () => {
  it('covers every author and receiver pair with a tension and a tip', () => {
    for (const author of COLORS) {
      for (const receiver of COLORS) {
        const entry = STYLE_MATRIX[author][receiver];
        expect(entry.tension.length).toBeGreaterThan(0);
        expect(entry.tip.length).toBeGreaterThan(0);
      }
    }
  });

  it('classifies the same colour as aligned, neighbours as adapt and opposites as clash', () => {
    expect(styleFit('D', 'D')).toBe('aligned');
    expect(styleFit('D', 'I')).toBe('adapt');
    expect(styleFit('C', 'D')).toBe('adapt');
    expect(styleFit('D', 'S')).toBe('clash');
    expect(styleFit('S', 'D')).toBe('clash');
    expect(styleFit('I', 'C')).toBe('clash');
    expect(styleFit('C', 'I')).toBe('clash');
  });

  it('stores the fit consistently with styleFit', () => {
    for (const author of COLORS) {
      for (const receiver of COLORS) {
        expect(STYLE_MATRIX[author][receiver].fit).toBe(styleFit(author, receiver));
      }
    }
  });
});

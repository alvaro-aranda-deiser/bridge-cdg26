import { describe, expect, it } from 'vitest';
import { COLORS } from '../../src/profile/services/domain/disc';
import { GUIDANCE, guidanceFor } from '../../src/profile/services/domain/guidance';

describe('guidanceFor', () => {
  it('is empty while there is no predominant colour', () => {
    expect(guidanceFor([])).toEqual([]);
  });

  it('returns one entry per predominant colour, in order', () => {
    const result = guidanceFor(['S', 'C']);

    expect(result.map((entry) => entry.color)).toEqual(['S', 'C']);
    expect(result[0]).toEqual({ color: 'S', ...GUIDANCE.S });
  });

  it.each(COLORS)('has actionable advice for %s', (color) => {
    expect(GUIDANCE[color].summary.length).toBeGreaterThan(0);
    expect(GUIDANCE[color].dos.length).toBeGreaterThanOrEqual(3);
    expect(GUIDANCE[color].donts.length).toBeGreaterThanOrEqual(3);
  });

  it.each(COLORS)('marks something important in the summary of %s, with every **bold** mark closed', (color) => {
    const marks = GUIDANCE[color].summary.match(/\*\*/g) ?? [];

    expect(marks.length).toBeGreaterThanOrEqual(2);
    expect(marks.length % 2).toBe(0);
    expect(GUIDANCE[color].summary).not.toMatch(/\*\*\s*\*\*/);
  });
});

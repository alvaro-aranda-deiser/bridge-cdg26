import { describe, expect, it } from 'vitest';
import {
  WEIGHT_COMMENT,
  WEIGHT_PAGE_SHARED,
  WEIGHT_PAGE_SOLE_EDITOR,
  pageWeight,
} from '../../src/analysis/services/domain/analysis';

describe('pageWeight', () => {
  it('counts a comment as one text and a page as a fraction of it', () => {
    expect(WEIGHT_COMMENT).toBe(1);
    expect(WEIGHT_PAGE_SOLE_EDITOR).toBe(0.5);
    expect(WEIGHT_PAGE_SHARED).toBe(0.25);
  });

  it('gives half a comment to a page nobody else edited', () => {
    expect(pageWeight('ada', ['ada'])).toBe(0.5);
  });

  it('gives a quarter of a comment when someone else edited the page too', () => {
    expect(pageWeight('ada', ['ada', 'bob'])).toBe(0.25);
    expect(pageWeight('ada', ['bob'])).toBe(0.25);
  });

  it('is cautious when the editors are unknown or empty: it does not claim the page is theirs alone', () => {
    expect(pageWeight('ada', undefined)).toBe(0.25);
    expect(pageWeight('ada', [])).toBe(0.25);
  });

  it('counts each editor once', () => {
    expect(pageWeight('ada', ['ada', 'ada'])).toBe(0.5);
  });
});

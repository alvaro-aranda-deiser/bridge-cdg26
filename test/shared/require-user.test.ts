import { describe, expect, it } from 'vitest';
import { requireUser } from '../../src/shared/controllers/guards/require-user';
import { AccessDeniedError } from '../../src/shared/domain/errors';

describe('requireUser guard', () => {
  it('returns the accountId when present', () => {
    expect(requireUser({ accountId: 'abc' })).toBe('abc');
  });

  it.each([undefined, {}, { accountId: '' }])('denies access for %j', (context) => {
    expect(() => requireUser(context)).toThrow(AccessDeniedError);
  });
});

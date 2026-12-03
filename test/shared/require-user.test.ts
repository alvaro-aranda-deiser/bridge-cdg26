import { describe, expect, it } from 'vitest';
import { requirePrincipal, requireUser } from '../../src/shared/controllers/guards/require-user';
import { AccessDeniedError } from '../../src/shared/domain/errors';

describe('requireUser guard', () => {
  it('returns the accountId when present', () => {
    expect(requireUser({ accountId: 'abc' })).toBe('abc');
  });

  it.each([undefined, {}, { accountId: '' }])('denies access for %j', (context) => {
    expect(() => requireUser(context)).toThrow(AccessDeniedError);
  });
});

describe('requirePrincipal guard', () => {
  it('returns the accountId of the invoking principal', () => {
    expect(requirePrincipal({ principal: { accountId: 'abc' } })).toBe('abc');
  });

  it.each([undefined, {}, { principal: {} }, { principal: { accountId: '' } }])('denies access for %j', (context) => {
    expect(() => requirePrincipal(context)).toThrow(AccessDeniedError);
  });
});

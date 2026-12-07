import { describe, expect, it } from 'vitest';
import { isRateLimit, isRetryable, rateLimitWaitMs } from '../../src/analysis/infrastructure/teamwork-graph';

describe('Teamwork Graph rate limit', () => {
  it('recognises the Graph asking to slow down, by message or by HTTP status', () => {
    expect(isRateLimit('Teamwork Graph: Rate limit exceeded for this request. Please reduce your request rate')).toBe(true);
    expect(isRateLimit('Teamwork Graph answered 429')).toBe(true);
  });

  it('does not take other errors for a rate limit', () => {
    expect(isRateLimit('Teamwork Graph: An operation is not implemented')).toBe(false);
    expect(isRateLimit('Teamwork Graph answered 500')).toBe(false);
  });

  it('retries the Graph asking to try again, but not a refusal or a real error', () => {
    expect(isRetryable('Permission checks are temporarily unavailable. Please retry after a short delay.')).toBe(true);
    expect(isRetryable('Rate limit exceeded for this request')).toBe(true);
    expect(isRetryable('User is not permitted to query this organization')).toBe(false);
    expect(isRetryable('An operation is not implemented')).toBe(false);
  });

  it('waits twice as long after each refusal', () => {
    expect([0, 1, 2, 3].map(rateLimitWaitMs)).toEqual([3000, 6000, 12000, 24000]);
  });
});

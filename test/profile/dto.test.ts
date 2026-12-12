import { describe, expect, it } from 'vitest';
import {
  parseGetProfile,
  parseListPeople,
  parseSetMode,
  parseSetTraits,
  toPersonRowDto,
} from '../../src/profile/controllers/dto';
import { ALL_TRAITS } from '../../src/profile/services/domain/disc';
import { ValidationError } from '../../src/shared/domain/errors';

describe('parseListPeople', () => {
  it('accepts an empty payload', () => {
    expect(parseListPeople(undefined)).toEqual({});
    expect(parseListPeople({})).toEqual({});
  });

  it('accepts a query and a colour', () => {
    expect(parseListPeople({ query: 'mar', color: 'S' })).toEqual({ query: 'mar', color: 'S' });
  });

  it('rejects an unknown colour', () => {
    expect(() => parseListPeople({ color: 'X' })).toThrow(ValidationError);
  });

  it('accepts the scope to list (a project key) and rejects one that is not a short text', () => {
    expect(parseListPeople({ scope: 'SUP' })).toEqual({ scope: 'SUP' });
    expect(() => parseListPeople({ scope: 5 })).toThrow(ValidationError);
    expect(() => parseListPeople({ scope: 'x'.repeat(201) })).toThrow(ValidationError);
  });

  it('rejects a query that is not a string or is too long', () => {
    expect(() => parseListPeople({ query: 5 })).toThrow(ValidationError);
    expect(() => parseListPeople({ query: 'x'.repeat(201) })).toThrow(ValidationError);
  });
});

describe('parseGetProfile', () => {
  it('requires a non-empty accountId', () => {
    expect(parseGetProfile({ accountId: 'abc' })).toEqual({ accountId: 'abc' });
    expect(() => parseGetProfile({ accountId: '' })).toThrow(ValidationError);
    expect(() => parseGetProfile(undefined)).toThrow(ValidationError);
  });
});

describe('parseSetTraits', () => {
  const traits = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 17]));

  it('accepts a request with all twelve traits', () => {
    expect(parseSetTraits({ accountId: 'abc', traits })).toEqual({ accountId: 'abc', traits });
  });

  it.each([
    [{ accountId: 'abc' }],
    [{ accountId: 'abc', traits: {} }],
    [{ accountId: 'abc', traits: { direct: 17 } }],
    [{ accountId: 'abc', traits: { ...traits, direct: '17' } }],
    [{ traits }],
    [undefined],
  ])('rejects %j', (payload) => {
    expect(() => parseSetTraits(payload)).toThrow(ValidationError);
  });
});

describe('parseSetMode', () => {
  it('accepts both modes', () => {
    expect(parseSetMode({ accountId: 'abc', mode: 'MANUAL' })).toEqual({ accountId: 'abc', mode: 'MANUAL' });
    expect(parseSetMode({ accountId: 'abc', mode: 'AUTOMATIC' })).toEqual({ accountId: 'abc', mode: 'AUTOMATIC' });
  });

  it.each([[{ accountId: 'abc', mode: 'manual' }], [{ accountId: 'abc' }], [{ accountId: '', mode: 'MANUAL' }], [undefined]])(
    'rejects %j',
    (payload) => {
      expect(() => parseSetMode(payload)).toThrow(ValidationError);
    },
  );
});

describe('toPersonRowDto', () => {
  it('omits avatarUrl when there is none', () => {
    const dto = toPersonRowDto({
      accountId: 'abc',
      displayName: 'Marta Ruiz',
      state: 'NO_DATA',
      scores: null,
      predominant: [],
      aboveAverage: [],
      textsAnalysed: 0,
      textsRead: 0,
      mode: 'AUTOMATIC',
      automaticAvailable: true,
    });

    expect('avatarUrl' in dto).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  parseGetProfile,
  parseListPeople,
  parseSetMode,
  parseSetTrait,
  toPersonRowDto,
} from '../../src/profile/controllers/dto';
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

describe('parseSetTrait', () => {
  it('accepts a valid request', () => {
    expect(parseSetTrait({ accountId: 'abc', trait: 'patient', value: 7 })).toEqual({
      accountId: 'abc',
      trait: 'patient',
      value: 7,
    });
  });

  it.each([
    [{ accountId: 'abc', trait: 'shy', value: 7 }],
    [{ accountId: 'abc', trait: 'patient', value: '7' }],
    [{ accountId: 'abc', trait: 'patient' }],
    [{ trait: 'patient', value: 7 }],
    [null],
  ])('rejects %j', (payload) => {
    expect(() => parseSetTrait(payload)).toThrow(ValidationError);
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
      textsAnalysed: 0,
      textsRead: 0,
      mode: 'AUTOMATIC',
      automaticAvailable: true,
    });

    expect('avatarUrl' in dto).toBe(false);
  });
});

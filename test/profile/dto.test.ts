import { describe, expect, it } from 'vitest';
import {
  parseApplyPreset,
  parseGetProfile,
  parseListPeople,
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

describe('parseApplyPreset', () => {
  it('accepts a colour and an account', () => {
    expect(parseApplyPreset({ accountId: 'abc', color: 'I' })).toEqual({ accountId: 'abc', color: 'I' });
  });

  it.each([[{ accountId: 'abc', color: 'Z' }], [{ accountId: 'abc' }], [{ color: 'D' }], [undefined]])(
    'rejects %j',
    (payload) => {
      expect(() => parseApplyPreset(payload)).toThrow(ValidationError);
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
      manuallyAdjusted: false,
    });

    expect('avatarUrl' in dto).toBe(false);
  });
});

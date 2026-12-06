import { describe, expect, it } from 'vitest';
import { emptyTraits } from '../../src/profile/services/domain/disc';
import type { Profile, ProfileChange } from '../../src/profile/services/domain/profile';
import {
  changeToParams,
  formatSqlDate,
  parseSqlDate,
  profileToParams,
  rowToChange,
  rowToProfile,
} from '../../src/profile/infrastructure/profile-row-mapper';

const PROFILE: Profile = {
  subjectId: 'marta',
  kind: 'user',
  traits: { ...emptyTraits(), patient: 9, precise: 7 },
  manuallyAdjusted: true,
  textsRead: 12,
  updatedAt: new Date('2026-12-07T10:00:00.123Z'),
};

function changeRow(params: ReturnType<typeof changeToParams>) {
  return {
    id: params[0],
    subject_id: params[1],
    trait: params[2],
    from_value: params[3],
    to_value: params[4],
    author_type: params[5],
    author_account_id: params[6],
    reason: params[7],
    changed_at: params[8],
  };
}

describe('SQL dates', () => {
  it('formats a Date as a UTC DATETIME(3) string', () => {
    expect(formatSqlDate(new Date('2026-12-07T10:00:00.123Z'))).toBe('2026-12-07 10:00:00.123');
  });

  it('parses a DATETIME(3) string as UTC', () => {
    expect(parseSqlDate('2026-12-07 10:00:00.123')).toEqual(new Date('2026-12-07T10:00:00.123Z'));
  });

  it('parses a DATETIME string without fraction', () => {
    expect(parseSqlDate('2026-12-07 10:00:00')).toEqual(new Date('2026-12-07T10:00:00Z'));
  });
});

describe('profile mapping', () => {
  it('round-trips a profile through its SQL parameters and row', () => {
    const [subjectId, kind, traits, manual, texts, updatedAt, weight] = profileToParams(PROFILE);

    const restored = rowToProfile({
      subject_id: subjectId,
      kind,
      traits,
      manually_adjusted: manual,
      texts_read: texts,
      updated_at: updatedAt,
      texts_weight: weight,
    });

    expect(restored).toEqual(PROFILE);
  });

  it('keeps a fractional text count in its own column and a whole number in the old one', () => {
    const profile = { ...PROFILE, textsRead: 3.75 };
    const params = profileToParams(profile);

    expect(params[4]).toBe(3);
    expect(params[6]).toBe(3.75);
    expect(
      rowToProfile({
        subject_id: 'marta',
        kind: 'user',
        traits: params[2],
        manually_adjusted: 1,
        texts_read: params[4],
        updated_at: params[5],
        texts_weight: '3.75',
      }).textsRead,
    ).toBe(3.75);
  });

  it('stores the manual flag as 0 or 1', () => {
    expect(profileToParams(PROFILE)[3]).toBe(1);
    expect(profileToParams({ ...PROFILE, manuallyAdjusted: false })[3]).toBe(0);
  });

  it('fills traits missing from stored JSON with zero, so new traits never break old rows', () => {
    const restored = rowToProfile({
      subject_id: 'marta',
      kind: 'user',
      traits: JSON.stringify({ patient: 9 }),
      manually_adjusted: 1,
      texts_read: 0,
      updated_at: '2026-12-07 10:00:00.000',
      texts_weight: 0,
    });

    expect(restored.traits).toEqual({ ...emptyTraits(), patient: 9 });
  });

  it('ignores unknown trait keys in stored JSON', () => {
    const restored = rowToProfile({
      subject_id: 'marta',
      kind: 'user',
      traits: JSON.stringify({ patient: 9, shy: 3 }),
      manually_adjusted: 0,
      texts_read: 0,
      updated_at: '2026-12-07 10:00:00.000',
      texts_weight: 0,
    });

    expect(restored.traits).toEqual({ ...emptyTraits(), patient: 9 });
  });

  it('falls back to empty traits when the stored JSON is corrupt', () => {
    const restored = rowToProfile({
      subject_id: 'marta',
      kind: 'user',
      traits: 'not json',
      manually_adjusted: 0,
      texts_read: 0,
      updated_at: '2026-12-07 10:00:00.000',
      texts_weight: 0,
    });

    expect(restored.traits).toEqual(emptyTraits());
  });
});

describe('change mapping', () => {
  const CHANGE: ProfileChange = {
    subjectId: 'marta',
    trait: 'patient',
    from: 0,
    to: 9,
    author: { type: 'user', accountId: 'laura' },
    at: new Date('2026-12-07T10:00:00.000Z'),
  };

  it('round-trips a change made by a user', () => {
    expect(rowToChange(changeRow(changeToParams('id-1', CHANGE)))).toEqual(CHANGE);
  });

  it('round-trips a change made by the AI, with a reason and no account id', () => {
    const aiChange: ProfileChange = { ...CHANGE, author: { type: 'ai' }, reason: 'Analytical +2 from this week' };
    const params = changeToParams('id-2', aiChange);

    expect(params[6]).toBeNull();
    expect(rowToChange(changeRow(params))).toEqual(aiChange);
  });
});

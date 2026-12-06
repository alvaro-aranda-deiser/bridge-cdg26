import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileService } from '../../src/profile/services/profile.service';
import { AccessDeniedError, NotFoundError, ValidationError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from './fakes';

const MARTA = { accountId: 'marta', displayName: 'Marta Ruiz' };
const CARLOS = { accountId: 'carlos', displayName: 'Carlos Vega' };
const NURIA = { accountId: 'nuria', displayName: 'Nuria Campos' };
const ACTOR = { type: 'user', accountId: 'laura' } as const;

describe('ProfileService', () => {
  let repository: InMemoryProfileRepository;
  let service: ProfileService;

  beforeEach(() => {
    repository = new InMemoryProfileRepository();
    service = new ProfileService(
      repository,
      new FakePersonDirectory([MARTA, CARLOS, NURIA]),
      () => new Date('2026-12-07T10:00:00Z'),
    );
  });

  describe('getProfile', () => {
    it('returns NO_DATA with no scores for a person nobody has set yet', async () => {
      const detail = await service.getProfile('marta');

      expect(detail.state).toBe('NO_DATA');
      expect(detail.scores).toBeNull();
      expect(detail.predominant).toEqual([]);
      expect(detail.sources).toEqual([]);
      expect(detail.manuallyAdjusted).toBe(false);
    });

    it('fails with NotFoundError for someone who is not in the directory', async () => {
      await expect(service.getProfile('ghost')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('setTrait', () => {
    it('stores the trait, marks the profile as manually adjusted and moves it to LEARNING', async () => {
      const detail = await service.setTrait('marta', 'patient', 9, ACTOR);

      expect(detail.traits.patient).toBe(9);
      expect(detail.state).toBe('LEARNING');
      expect(detail.scores?.S).toBe(30);
    });

    it('records who changed what, from and to', async () => {
      await service.setTrait('marta', 'patient', 9, ACTOR);
      await service.getProfile('marta');

      expect(await repository.listChanges('marta')).toEqual([
        expect.objectContaining({
          subjectId: 'marta',
          trait: 'patient',
          from: 0,
          to: 9,
          author: ACTOR,
          at: new Date('2026-12-07T10:00:00Z'),
        }),
      ]);
    });

    it('does not record a change when the value is the same', async () => {
      await service.setTrait('marta', 'patient', 9, ACTOR);
      await service.setTrait('marta', 'patient', 9, ACTOR);

      expect(repository.changes).toHaveLength(1);
    });

    it.each([-1, 11, 4.5, Number.NaN])('rejects the invalid value %s', async (value) => {
      await expect(service.setTrait('marta', 'patient', value, ACTOR)).rejects.toBeInstanceOf(ValidationError);
    });

    it('rejects an unknown trait', async () => {
      await expect(
        // @ts-expect-error deliberately invalid trait key
        service.setTrait('marta', 'shy', 5, ACTOR),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('fails with NotFoundError for someone who is not in the directory', async () => {
      await expect(service.setTrait('ghost', 'patient', 5, ACTOR)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('listPeople', () => {
    beforeEach(async () => {
      await service.setTrait('marta', 'patient', 9, ACTOR);
      await service.setTrait('marta', 'collaborative', 9, ACTOR);
      await service.setTrait('marta', 'consistent', 9, ACTOR);
      await service.setTrait('carlos', 'direct', 9, ACTOR);
      await service.setTrait('carlos', 'decisive', 9, ACTOR);
      await service.setTrait('carlos', 'resultsOriented', 9, ACTOR);
    });

    it('lists everybody in the directory, including people without a profile', async () => {
      const rows = await service.listPeople({});

      expect(rows.map((r) => r.accountId)).toEqual(['carlos', 'marta', 'nuria']);
      expect(rows.find((r) => r.accountId === 'nuria')).toMatchObject({ state: 'NO_DATA', scores: null });
    });

    it('filters by name, ignoring case', async () => {
      const rows = await service.listPeople({ query: 'mart' });

      expect(rows.map((r) => r.accountId)).toEqual(['marta']);
    });

    it('filters by predominant colour', async () => {
      const rows = await service.listPeople({ color: 'S' });

      expect(rows.map((r) => r.accountId)).toEqual(['marta']);
      expect(rows[0]?.predominant).toEqual(['S']);
    });

    it('never returns people without data when filtering by colour', async () => {
      const rows = await service.listPeople({ color: 'D' });

      expect(rows.map((r) => r.accountId)).toEqual(['carlos']);
    });
  });

  describe('applyPreset', () => {
    it('fills the profile so the chosen colour is predominant and records each change', async () => {
      const detail = await service.applyPreset('marta', 'C', ACTOR);

      expect(detail.state).toBe('LEARNING');
      expect(detail.predominant).toEqual(['C']);
      expect(detail.manuallyAdjusted).toBe(true);
      expect(repository.changes).toHaveLength(12);
      expect(repository.changes.every((c) => c.author.type === 'user')).toBe(true);
    });

    it('records only the traits that actually change', async () => {
      await service.applyPreset('marta', 'D', ACTOR);
      await service.applyPreset('marta', 'D', ACTOR);
      expect(repository.changes).toHaveLength(12);
      await service.applyPreset('marta', 'I', ACTOR);
      expect(repository.changes).toHaveLength(12 + 6);
    });

    it('rejects an unknown colour and an unknown person', async () => {
      await expect(service.applyPreset('marta', 'X' as never, ACTOR)).rejects.toBeInstanceOf(ValidationError);
      await expect(service.applyPreset('ghost', 'D', ACTOR)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('guidance', () => {
    it('is empty without data and follows the predominant colours otherwise', async () => {
      expect((await service.getProfile('nuria')).guidance).toEqual([]);

      await service.applyPreset('nuria', 'S', ACTOR);
      const detail = await service.getProfile('nuria');

      expect(detail.guidance.map((entry) => entry.color)).toEqual(['S']);
    });
  });

  it('exposes AccessDeniedError as a distinct shared error', () => {
    expect(new AccessDeniedError('x').name).toBe('AccessDeniedError');
  });
});

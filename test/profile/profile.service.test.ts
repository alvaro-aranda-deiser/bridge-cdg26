import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileService } from '../../src/profile/services/profile.service';
import { AccessDeniedError, NotFoundError, ValidationError } from '../../src/shared/domain/errors';
import { emptyTraits, type TraitScores } from '../../src/profile/services/domain/disc';
import { applyPreset } from './presets';
import { FakeAnalysisReset, FakePersonDirectory, InMemoryProfileRepository } from './fakes';

const MARTA = { accountId: 'marta', displayName: 'Marta Ruiz' };
const CARLOS = { accountId: 'carlos', displayName: 'Carlos Vega' };
const NURIA = { accountId: 'nuria', displayName: 'Nuria Campos' };
const ACTOR = { type: 'user', accountId: 'laura' } as const;

describe('ProfileService', () => {
  let repository: InMemoryProfileRepository;
  let service: ProfileService;
  let reset: FakeAnalysisReset;

  beforeEach(() => {
    repository = new InMemoryProfileRepository();
    reset = new FakeAnalysisReset();
    service = new ProfileService(
      repository,
      new FakePersonDirectory([MARTA, CARLOS, NURIA]),
      () => new Date('2026-12-07T10:00:00Z'),
      'user',
      reset,
    );
  });

  describe('getProfile', () => {
    it('returns NO_DATA with no scores for a person nobody has set yet', async () => {
      const detail = await service.getProfile('marta');

      expect(detail.state).toBe('NO_DATA');
      expect(detail.scores).toBeNull();
      expect(detail.predominant).toEqual([]);
      expect(detail.sources).toEqual([]);
      expect(detail.mode).toBe('AUTOMATIC');
      expect(detail.automaticAvailable).toBe(true);
    });

    it('fails with NotFoundError for someone who is not in the directory', async () => {
      await expect(service.getProfile('ghost')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('setTrait', () => {
    beforeEach(async () => {
      await service.setMode('marta', 'MANUAL', ACTOR);
    });

    it('stores the trait in a manual profile and moves it to LEARNING', async () => {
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

    it('refuses to edit a profile in automatic mode and changes nothing', async () => {
      await expect(service.setTrait('carlos', 'patient', 5, ACTOR)).rejects.toBeInstanceOf(ValidationError);
      expect(repository.profiles.has('carlos')).toBe(false);
      expect(repository.changes).toHaveLength(0);
    });
  });

  describe('listPeople', () => {
    beforeEach(async () => {
      await service.setMode('marta', 'MANUAL', ACTOR);
      await service.setMode('carlos', 'MANUAL', ACTOR);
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

  describe('guidance', () => {
    it('is empty without data and follows the predominant colours otherwise', async () => {
      expect((await service.getProfile('nuria')).guidance).toEqual([]);

      await applyPreset(service, 'nuria', 'S');
      const detail = await service.getProfile('nuria');

      expect(detail.guidance.map((entry) => entry.color)).toEqual(['S']);
    });
  });

  it('exposes AccessDeniedError as a distinct shared error', () => {
    expect(new AccessDeniedError('x').name).toBe('AccessDeniedError');
  });

  describe('setMode', () => {
    const NOW = new Date('2026-12-07T10:00:00Z');

    function traits(overrides: Partial<TraitScores>): TraitScores {
      return { ...emptyTraits(), ...overrides };
    }

    it('starts every person in automatic mode, with no stored profile', async () => {
      expect(await service.listPeople({})).toSatisfy((rows: { mode: string }[]) => rows.every((row) => row.mode === 'AUTOMATIC'));
      expect(repository.profiles.size).toBe(0);
    });

    it('switches to manual keeping the current traits as a starting point', async () => {
      await repository.save({ subjectId: 'marta', kind: 'user', traits: traits({ direct: 7 }), mode: 'AUTOMATIC', textsRead: 4, updatedAt: NOW });
      await repository.addSourceTexts('marta', 'jira-comments', 4, 4);

      const detail = await service.setMode('marta', 'MANUAL', ACTOR);

      expect(detail).toMatchObject({ mode: 'MANUAL', textsAnalysed: 4, automaticKept: true });
      expect(detail.traits.direct).toBe(7);
      expect(repository.changes).toHaveLength(0);
      expect(reset.forgotten).toEqual([]);
    });

    it('keeps what the analysis calculated, unused, while manual', async () => {
      await repository.save({ subjectId: 'marta', kind: 'user', traits: traits({ direct: 7 }), mode: 'AUTOMATIC', textsRead: 4, updatedAt: NOW });
      await service.setMode('marta', 'MANUAL', ACTOR);

      await service.setTrait('marta', 'direct', 2, ACTOR);

      const saved = repository.profiles.get('marta');
      expect(saved?.traits.direct).toBe(2);
      expect(saved?.automaticTraits?.direct).toBe(7);
      expect(saved?.textsRead).toBe(4);
    });

    it('creates an empty manual profile for someone with no data', async () => {
      const detail = await service.setMode('nuria', 'MANUAL', ACTOR);

      expect(detail).toMatchObject({ mode: 'MANUAL', state: 'NO_DATA', scores: null, automaticKept: false });
      expect(repository.profiles.get('nuria')?.automaticTraits).toBeUndefined();
    });

    it('goes back to automatic restoring the kept traits, recording what changed and not forgetting any text', async () => {
      await repository.save({ subjectId: 'marta', kind: 'user', traits: traits({ direct: 7 }), mode: 'AUTOMATIC', textsRead: 4, updatedAt: NOW });
      await repository.addSourceTexts('marta', 'jira-comments', 4, 4);
      await service.setMode('marta', 'MANUAL', ACTOR);
      await service.setTrait('marta', 'direct', 2, ACTOR);
      repository.changes.length = 0;

      const detail = await service.setMode('marta', 'AUTOMATIC', ACTOR);

      expect(detail).toMatchObject({ mode: 'AUTOMATIC', textsAnalysed: 4, textsRead: 4 });
      expect(detail.traits.direct).toBe(7);
      expect(repository.profiles.get('marta')?.automaticTraits).toBeUndefined();
      expect(repository.changes).toEqual([
        expect.objectContaining({ trait: 'direct', from: 2, to: 7, author: ACTOR, reason: 'Switched to automatic mode' }),
      ]);
      expect(reset.forgotten).toEqual([]);
    });

    it('starts over when nothing was kept aside: empties the profile and makes the analysis forget the person', async () => {
      await repository.save({ subjectId: 'marta', kind: 'user', traits: traits({ direct: 9, patient: 4 }), mode: 'MANUAL', textsRead: 4, updatedAt: NOW });
      await repository.addSourceTexts('marta', 'jira-comments', 4, 4);

      const detail = await service.setMode('marta', 'AUTOMATIC', ACTOR);

      expect(detail).toMatchObject({ state: 'NO_DATA', mode: 'AUTOMATIC', textsAnalysed: 0, sources: [] });
      expect(repository.profiles.has('marta')).toBe(false);
      expect(reset.forgotten).toEqual(['marta']);
      expect(await repository.listChanges('marta')).toHaveLength(2);
    });

    it('does nothing when the profile already is in that mode', async () => {
      await service.setMode('marta', 'AUTOMATIC', ACTOR);
      await service.setMode('nuria', 'MANUAL', ACTOR);
      const before = repository.profiles.get('nuria');

      await service.setMode('nuria', 'MANUAL', ACTOR);

      expect(repository.profiles.has('marta')).toBe(false);
      expect(repository.profiles.get('nuria')).toBe(before);
    });

    it('rejects an unknown mode and an unknown person', async () => {
      await expect(service.setMode('marta', 'BOTH' as never, ACTOR)).rejects.toBeInstanceOf(ValidationError);
      await expect(service.setMode('ghost', 'MANUAL', ACTOR)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('keeps customers manual: they are never analysed', async () => {
      const customers = new ProfileService(repository, new FakePersonDirectory([MARTA]), () => NOW, 'customer');

      expect(await customers.getProfile('marta')).toMatchObject({ mode: 'MANUAL', automaticAvailable: false });
      await expect(customers.setMode('marta', 'AUTOMATIC', ACTOR)).rejects.toBeInstanceOf(ValidationError);
      await expect(customers.setTrait('marta', 'direct', 6, ACTOR)).resolves.toMatchObject({ mode: 'MANUAL' });
    });
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileService } from '../../src/profile/services/profile.service';
import { AccessDeniedError, NotFoundError, ValidationError } from '../../src/shared/domain/errors';
import { balancedTraits, emptyTraits, type TraitScores } from '../../src/profile/services/domain/disc';
import { applyPreset, pointsWith, presetPoints } from './presets';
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

  describe('setTraits', () => {
    const steady = pointsWith({ patient: 30, collaborative: 30, consistent: 30 });

    beforeEach(async () => {
      await service.setMode('marta', 'MANUAL', ACTOR);
    });

    it('stores the twelve traits of a manual profile and moves it to LEARNING', async () => {
      const detail = await service.setTraits('marta', steady, ACTOR);

      expect(detail.traits).toEqual(steady);
      expect(detail.state).toBe('LEARNING');
      expect(detail.scores?.S).toBe(90);
      expect(detail.predominant).toEqual(['S']);
    });

    it('shows the highest colour as predominant and the other colours over the average as above average', async () => {
      const detail = await service.setTraits(
        'marta',
        pointsWith({ direct: 25, decisive: 25, resultsOriented: 25, enthusiastic: 20, sociable: 20, persuasive: 18 }),
        ACTOR,
      );

      expect(detail.scores).toMatchObject({ D: 75, I: 58 });
      expect(detail.predominant).toEqual(['D']);
      expect(detail.aboveAverage).toEqual(['I']);
    });

    it('shows no predominant colour for a profile that is at the average everywhere', async () => {
      const detail = await service.setTraits('marta', balancedTraits(), ACTOR);

      expect(detail.scores).toEqual({ D: 50, I: 50, S: 50, C: 50 });
      expect(detail.predominant).toEqual([]);
      expect(detail.aboveAverage).toEqual([]);
    });

    it('records who changed which traits, from and to', async () => {
      await service.setTraits('marta', steady, ACTOR);

      const changes = await repository.listChanges('marta');
      expect(changes).toHaveLength(12);
      expect(changes).toContainEqual(
        expect.objectContaining({ subjectId: 'marta', trait: 'patient', from: 0, to: 30, author: ACTOR, at: new Date('2026-12-07T10:00:00Z') }),
      );
    });

    it('records only the traits that change', async () => {
      await service.setTraits('marta', steady, ACTOR);
      await service.setTraits('marta', steady, ACTOR);
      expect(repository.changes).toHaveLength(12);

      await service.setTraits('marta', { ...steady, patient: steady.patient - 1, direct: steady.direct + 1 }, ACTOR);
      expect(repository.changes).toHaveLength(14);
    });

    it('rejects a total that is not 200 and says how many points are left or over', async () => {
      await expect(service.setTraits('marta', { ...steady, direct: steady.direct - 3 }, ACTOR)).rejects.toThrow(/3 points are still to assign/);
      await expect(service.setTraits('marta', { ...steady, direct: steady.direct + 2 }, ACTOR)).rejects.toThrow(/2 points over/);
      expect(repository.changes).toHaveLength(0);
    });

    it.each([0, 34, 4.5, Number.NaN])('rejects a trait with the invalid value %s and saves nothing', async (value) => {
      await expect(service.setTraits('marta', { ...steady, direct: value }, ACTOR)).rejects.toBeInstanceOf(ValidationError);
      expect(repository.changes).toHaveLength(0);
    });

    it('fails with NotFoundError for someone who is not in the directory', async () => {
      await expect(service.setTraits('ghost', steady, ACTOR)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('refuses to edit a profile in automatic mode and changes nothing', async () => {
      await expect(service.setTraits('carlos', steady, ACTOR)).rejects.toBeInstanceOf(ValidationError);
      expect(repository.profiles.has('carlos')).toBe(false);
      expect(repository.changes).toHaveLength(0);
    });
  });

  describe('listPeople', () => {
    beforeEach(async () => {
      await service.setMode('marta', 'MANUAL', ACTOR);
      await service.setMode('carlos', 'MANUAL', ACTOR);
      await service.setTraits('marta', presetPoints('S'), ACTOR);
      await service.setTraits('carlos', presetPoints('D'), ACTOR);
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

    it('lists only the people of the scope asked for, such as one project', async () => {
      const scoped = new ProfileService(
        new InMemoryProfileRepository(),
        new FakePersonDirectory([MARTA, CARLOS, NURIA], { SUP: ['marta', 'nuria'], OPS: ['carlos'] }),
        () => new Date('2026-12-09T10:00:00Z'),
        'customer',
      );

      expect((await scoped.listPeople({ scope: 'SUP' })).map((r) => r.accountId)).toEqual(['marta', 'nuria']);
      expect((await scoped.listPeople({ scope: 'OPS' })).map((r) => r.accountId)).toEqual(['carlos']);
      expect(await scoped.listPeople({ scope: 'NONE' })).toEqual([]);
    });

    it('never returns people without data when filtering by colour', async () => {
      const rows = await service.listPeople({ color: 'D' });

      expect(rows.map((r) => r.accountId)).toEqual(['carlos']);
    });

    it('is not truncated when the directory lists everybody', async () => {
      const list = await service.browsePeople({});

      expect(list.truncated).toBe(false);
      expect(list.rows.map((r) => r.accountId)).toEqual(['carlos', 'marta', 'nuria']);
    });

    it('says the list is truncated when the directory has more people than it listed, and still lists them', async () => {
      const capped = new ProfileService(
        new InMemoryProfileRepository(),
        new FakePersonDirectory([MARTA, CARLOS, NURIA], {}, true),
        () => new Date('2026-12-09T10:00:00Z'),
      );

      const list = await capped.browsePeople({});

      expect(list.truncated).toBe(true);
      expect(list.rows.map((r) => r.accountId)).toEqual(['carlos', 'marta', 'nuria']);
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

      await service.setTraits('marta', pointsWith({ direct: 2 }), ACTOR);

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
      const analysed = pointsWith({ direct: 20 });
      await repository.save({ subjectId: 'marta', kind: 'user', traits: analysed, mode: 'AUTOMATIC', textsRead: 4, updatedAt: NOW });
      await repository.addSourceTexts('marta', 'jira-comments', 4, 4);
      await service.setMode('marta', 'MANUAL', ACTOR);
      await service.setTraits('marta', pointsWith({ direct: 2 }), ACTOR);
      repository.changes.length = 0;

      const detail = await service.setMode('marta', 'AUTOMATIC', ACTOR);

      expect(detail).toMatchObject({ mode: 'AUTOMATIC', textsAnalysed: 4, textsRead: 4 });
      expect(detail.traits).toEqual(analysed);
      expect(repository.profiles.get('marta')?.automaticTraits).toBeUndefined();
      expect(repository.changes).toContainEqual(
        expect.objectContaining({ trait: 'direct', from: 2, to: 20, author: ACTOR, reason: 'Switched to automatic mode' }),
      );
      expect(repository.changes.every((change) => change.reason === 'Switched to automatic mode')).toBe(true);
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
      await expect(customers.setTraits('marta', presetPoints('C'), ACTOR)).resolves.toMatchObject({ mode: 'MANUAL' });
    });
  });

  describe('scoreAssessment', () => {
    const answers = () =>
      service.assessmentQuestions().map((q) => ({ questionId: q.id, most: q.statements[0]!.id, least: q.statements[1]!.id }));

    it('returns valid traits without saving or recording anything', async () => {
      const traits = await service.scoreAssessment('marta', answers());

      expect(Object.values(traits).reduce((sum, value) => sum + value, 0)).toBe(200);
      expect(await repository.find('marta')).toBeUndefined();
      expect(await repository.listChanges('marta')).toEqual([]);
    });

    it('fails with NotFoundError for someone who is not in the directory', async () => {
      await expect(service.scoreAssessment('ghost', answers())).rejects.toBeInstanceOf(NotFoundError);
    });
  });
});

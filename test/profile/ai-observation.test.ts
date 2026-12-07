import { describe, expect, it } from 'vitest';
import {
  ALL_TRAITS,
  TOTAL_POINTS,
  type TraitScores,
  balancedTraits,
  emptyTraits,
  isValidTraitValue,
  pointsFromObservation,
  totalPoints,
} from '../../src/profile/services/domain/disc';
import { blendPoints } from '../../src/profile/services/domain/blend';
import { ProfileService } from '../../src/profile/services/profile.service';
import { FakePersonDirectory, InMemoryProfileRepository } from './fakes';

const NOW = new Date('2026-12-05T10:00:00Z');

function traits(value: number, overrides: Partial<TraitScores> = {}): TraitScores {
  return { ...(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, value])) as TraitScores), ...overrides };
}

function setup() {
  const repository = new InMemoryProfileRepository();
  const service = new ProfileService(repository, new FakePersonDirectory([]), () => NOW);
  return { repository, service };
}

describe('blendPoints', () => {
  const low = balancedTraits();
  const high = pointsFromObservation(traits(0, { direct: 10 }));

  it('takes the observation as is when there is nothing to blend with', () => {
    expect(blendPoints(emptyTraits(), 0, high, 3)).toEqual(high);
  });

  it('weights the current points by the texts already read', () => {
    const half = blendPoints(low, 10, high, 10);

    expect(half.direct).toBeGreaterThan(low.direct);
    expect(half.direct).toBeLessThan(high.direct);
    expect(totalPoints(half)).toBe(TOTAL_POINTS);
  });

  it('moves slowly when many texts were already read', () => {
    const slow = blendPoints(low, 30, high, 3);
    const fast = blendPoints(low, 3, high, 3);

    expect(slow.direct).toBeLessThan(fast.direct);
  });

  it('always adds up to the total and stays in range', () => {
    for (const [prior, texts] of [[1, 1], [5, 5], [40, 1], [1, 40]] as const) {
      const blended = blendPoints(low, prior, high, texts);
      expect(totalPoints(blended)).toBe(TOTAL_POINTS);
      expect(ALL_TRAITS.every((trait) => isValidTraitValue(blended[trait]))).toBe(true);
    }
  });
});

const EVIDENCE = { sourceId: 'jira-comments', texts: 4 };

describe('ProfileService.applyAiObservation', () => {
  it('creates a LEARNING profile from the first observation of enough texts', async () => {
    const { repository, service } = setup();

    const result = await service.applyAiObservation(
      'ada',
      { traits: traits(0, { direct: 9, decisive: 8, resultsOriented: 9 }), reasons: { D: 'Asks for decisions by a deadline' } },
      5,
      EVIDENCE,
    );

    expect(result.applied).toBe(true);
    expect(result.state).toBe('LEARNING');
    const saved = repository.profiles.get('ada');
    expect(saved?.textsRead).toBe(5);
    expect(saved?.mode).toBe('AUTOMATIC');
    expect(totalPoints(saved?.traits ?? emptyTraits())).toBe(TOTAL_POINTS);
    expect(saved?.traits.direct).toBeGreaterThan(saved?.traits.patient ?? 99);
  });

  it('counts the texts even when no trait changes, and records AI changes with the reason of their colour', async () => {
    const { repository, service } = setup();

    await service.applyAiObservation('ada', { traits: traits(0, { direct: 9 }), reasons: { D: 'Direct requests' } }, 4, EVIDENCE);
    await service.applyAiObservation('ada', { traits: traits(0, { direct: 9 }), reasons: {} }, 4, EVIDENCE);

    expect(repository.profiles.get('ada')?.textsRead).toBe(8);
    const directChanges = repository.changes.filter((change) => change.trait === 'direct');
    expect(directChanges).toHaveLength(1);
    expect(directChanges[0]).toMatchObject({ from: 0, author: { type: 'ai' }, reason: 'Direct requests' });
  });

  it('adds up the texts of each source, counting every text once whatever its weight', async () => {
    const { repository, service } = setup();

    await service.applyAiObservation('ada', { traits: traits(0, { direct: 9 }), reasons: {} }, 3, { sourceId: 'jira-comments', texts: 3 });
    await service.applyAiObservation('ada', { traits: traits(0, { direct: 9 }), reasons: {} }, 0.5, { sourceId: 'confluence-pages', texts: 1 });
    await service.applyAiObservation('ada', { traits: traits(0, { direct: 9 }), reasons: {} }, 2, { sourceId: 'jira-comments', texts: 2 });

    expect(await repository.listSourceTexts(['ada'])).toEqual(
      new Map([
        [
          'ada',
          [
            { sourceId: 'jira-comments', texts: 5, weight: 5 },
            { sourceId: 'confluence-pages', texts: 1, weight: 0.5 },
          ],
        ],
      ]),
    );
  });

  it('records no source texts for a STABLE profile, which ignores the observation', async () => {
    const { repository, service } = setup();
    await repository.save({ subjectId: 'ada', kind: 'user', traits: traits(3), mode: 'AUTOMATIC', textsRead: 40, updatedAt: NOW });

    await service.applyAiObservation('ada', { traits: traits(9), reasons: {} }, 5, EVIDENCE);

    expect((await repository.listSourceTexts(['ada'])).size).toBe(0);
  });

  it('leaves a manual profile untouched and counts nothing', async () => {
    const { repository, service } = setup();
    await repository.save({ subjectId: 'ada', kind: 'user', traits: traits(2), mode: 'MANUAL', textsRead: 4, updatedAt: NOW });

    const result = await service.applyAiObservation('ada', { traits: traits(8), reasons: {} }, 3, EVIDENCE);

    expect(result.applied).toBe(false);
    expect(repository.profiles.get('ada')).toMatchObject({ mode: 'MANUAL', textsRead: 4 });
    expect(repository.profiles.get('ada')?.traits.direct).toBe(2);
    expect(repository.changes).toHaveLength(0);
    expect((await repository.listSourceTexts(['ada'])).size).toBe(0);
  });

  it('leaves a STABLE profile untouched', async () => {
    const { repository, service } = setup();
    await repository.save({
      subjectId: 'ada',
      kind: 'user',
      traits: traits(3),
      mode: 'AUTOMATIC',
      textsRead: 40,
      updatedAt: NOW,
    });

    const result = await service.applyAiObservation('ada', { traits: traits(9), reasons: {} }, 5, EVIDENCE);

    expect(result).toEqual({ applied: false, state: 'STABLE' });
    expect(repository.profiles.get('ada')?.textsRead).toBe(40);
    expect(repository.profiles.get('ada')?.traits.direct).toBe(3);
    expect(repository.changes).toHaveLength(0);
  });

  it('ignores an observation of zero texts and rejects out of range values', async () => {
    const { repository, service } = setup();

    expect((await service.applyAiObservation('ada', { traits: emptyTraits(), reasons: {} }, 0, EVIDENCE)).applied).toBe(false);
    await expect(service.applyAiObservation('ada', { traits: traits(11), reasons: {} }, 3, EVIDENCE)).rejects.toThrow();
    expect(repository.profiles.size).toBe(0);
  });

  it('reports the analysis state of many people at once', async () => {
    const { repository, service } = setup();
    await repository.save({ subjectId: 'stable', kind: 'user', traits: traits(3), mode: 'AUTOMATIC', textsRead: 50, updatedAt: NOW });

    const states = await service.analysisStates(['stable', 'new']);

    expect(states.get('stable')).toEqual({ state: 'STABLE', textsRead: 50, mode: 'AUTOMATIC' });
    expect(states.get('new')).toEqual({ state: 'NO_DATA', textsRead: 0, mode: 'AUTOMATIC' });
  });
});

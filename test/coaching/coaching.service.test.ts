import { beforeEach, describe, expect, it } from 'vitest';
import { CoachingService } from '../../src/coaching/services/coaching.service';
import { ProfileService } from '../../src/profile/services/profile.service';
import { ValidationError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from '../profile/fakes';

const LAURA = { accountId: 'laura', displayName: 'Laura Gil' };
const MARTA = { accountId: 'marta', displayName: 'Marta Ruiz' };
const MARTIN = { accountId: 'martin', displayName: 'Martin Soto' };
const CARLOS = { accountId: 'carlos', displayName: 'Carlos Vega' };
const ACTOR = { type: 'user', accountId: 'laura' } as const;

describe('CoachingService', () => {
  let profiles: ProfileService;
  let service: CoachingService;

  beforeEach(() => {
    profiles = new ProfileService(
      new InMemoryProfileRepository(),
      new FakePersonDirectory([LAURA, MARTA, MARTIN, CARLOS]),
      () => new Date('2026-12-09T10:00:00Z'),
    );
    service = new CoachingService(profiles);
  });

  it('advises on one suggestion per type plus the style tension when both profiles exist', async () => {
    await profiles.applyPreset('laura', 'D', ACTOR);
    await profiles.applyPreset('carlos', 'S', ACTOR);

    const advice = await service.advise('laura', 'Carlos');

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.receiver).toMatchObject({ accountId: 'carlos', predominant: ['S'] });
    expect(advice.suggestions.map((s) => s.type)).toEqual(['STRUCTURE', 'TONE', 'LENGTH', 'DETAIL', 'CALL_TO_ACTION']);
    expect(advice.style).toMatchObject({ author: 'D', receiver: 'S', fit: 'clash' });
    expect(advice.notes).toEqual([]);
  });

  it('still advises from the receiver alone when the author has no profile, and says so', async () => {
    await profiles.applyPreset('carlos', 'C', ACTOR);

    const advice = await service.advise('laura', 'Carlos');

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.style).toBeUndefined();
    expect(advice.notes.join(' ')).toMatch(/your own profile/i);
  });

  it('asks to set a profile when the receiver has none', async () => {
    const advice = await service.advise('laura', 'Carlos');

    expect(advice).toMatchObject({ kind: 'NO_PROFILE', receiver: { accountId: 'carlos' } });
  });

  it('lists candidates when the name is ambiguous', async () => {
    const advice = await service.advise('laura', 'mart');

    expect(advice.kind).toBe('AMBIGUOUS');
    if (advice.kind !== 'AMBIGUOUS') return;
    expect(advice.candidates.map((c) => c.accountId)).toEqual(['marta', 'martin']);
  });

  it('prefers an exact name match over partial matches', async () => {
    await profiles.applyPreset('marta', 'I', ACTOR);

    const advice = await service.advise('laura', 'marta ruiz');

    expect(advice).toMatchObject({ kind: 'ADVICE', receiver: { accountId: 'marta' } });
  });

  it('reports a receiver that does not exist', async () => {
    expect(await service.advise('laura', 'Zoe')).toEqual({ kind: 'NOT_FOUND', query: 'Zoe' });
  });

  it('mentions secondary colours instead of hiding them', async () => {
    await profiles.setTrait('carlos', 'direct', 8, ACTOR);
    await profiles.setTrait('carlos', 'decisive', 8, ACTOR);
    await profiles.setTrait('carlos', 'resultsOriented', 8, ACTOR);
    await profiles.setTrait('carlos', 'analytical', 8, ACTOR);
    await profiles.setTrait('carlos', 'precise', 8, ACTOR);
    await profiles.setTrait('carlos', 'systematic', 8, ACTOR);

    const advice = await service.advise('laura', 'Carlos');

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.receiver.predominant).toEqual(['D', 'C']);
    expect(advice.notes.join(' ')).toMatch(/also leans/i);
  });

  it('rejects an empty receiver', async () => {
    await expect(service.advise('laura', '   ')).rejects.toBeInstanceOf(ValidationError);
  });
});

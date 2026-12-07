import { beforeEach, describe, expect, it } from 'vitest';
import { CoachingService } from '../../src/coaching/services/coaching.service';
import { ProfileService } from '../../src/profile/services/profile.service';
import { ValidationError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from '../profile/fakes';
import { applyPreset } from '../profile/presets';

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
    await applyPreset(profiles, 'laura', 'D');
    await applyPreset(profiles, 'carlos', 'S');

    const advice = await service.advise('laura', { receiver: 'Carlos' });

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.receiver).toMatchObject({ accountId: 'carlos' });
    expect(advice.predominant).toEqual(['S']);
    expect(advice.suggestions.map((s) => s.type)).toEqual(['STRUCTURE', 'TONE', 'LENGTH', 'DETAIL', 'CALL_TO_ACTION']);
    expect(advice.style).toMatchObject({ author: 'D', receiver: 'S', fit: 'clash' });
    expect(advice.notes).toEqual([]);
  });

  it('still advises from the receiver alone when the author has no profile, and says so', async () => {
    await applyPreset(profiles, 'carlos', 'C');

    const advice = await service.advise('laura', { receiver: 'Carlos' });

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.style).toBeUndefined();
    expect(advice.notes.join(' ')).toMatch(/your own profile/i);
  });

  it('asks to set a profile when the receiver has none', async () => {
    const advice = await service.advise('laura', { receiver: 'Carlos' });

    expect(advice).toMatchObject({ kind: 'NO_PROFILE', receiver: { accountId: 'carlos' } });
  });

  it('lists candidates when the name is ambiguous', async () => {
    const advice = await service.advise('laura', { receiver: 'mart' });

    expect(advice.kind).toBe('AMBIGUOUS');
    if (advice.kind !== 'AMBIGUOUS') return;
    expect(advice.candidates.map((c) => c.accountId)).toEqual(['marta', 'martin']);
  });

  it('prefers an exact name match over partial matches', async () => {
    await applyPreset(profiles, 'marta', 'I');

    const advice = await service.advise('laura', { receiver: 'marta ruiz' });

    expect(advice).toMatchObject({ kind: 'ADVICE', receiver: { accountId: 'marta' } });
  });

  it('reports a receiver that does not exist', async () => {
    expect(await service.advise('laura', { receiver: 'Zoe' })).toEqual({ kind: 'NOT_FOUND', query: 'Zoe' });
  });

  it('mentions secondary colours instead of hiding them', async () => {
    await profiles.setMode('carlos', 'MANUAL', ACTOR);
    await profiles.setTrait('carlos', 'direct', 8, ACTOR);
    await profiles.setTrait('carlos', 'decisive', 8, ACTOR);
    await profiles.setTrait('carlos', 'resultsOriented', 8, ACTOR);
    await profiles.setTrait('carlos', 'analytical', 8, ACTOR);
    await profiles.setTrait('carlos', 'precise', 8, ACTOR);
    await profiles.setTrait('carlos', 'systematic', 8, ACTOR);

    const advice = await service.advise('laura', { receiver: 'Carlos' });

    expect(advice.kind).toBe('ADVICE');
    if (advice.kind !== 'ADVICE') return;
    expect(advice.predominant).toEqual(['D', 'C']);
    expect(advice.notes.join(' ')).toMatch(/also leans/i);
  });

  it('rejects an empty receiver', async () => {
    await expect(service.advise('laura', { receiver: '   ' })).rejects.toBeInstanceOf(ValidationError);
  });

  describe('by colours', () => {
    it('advises from the colours alone, with no receiver', async () => {
      const advice = await service.advise('laura', { colors: ['C'] });

      expect(advice.kind).toBe('ADVICE');
      if (advice.kind !== 'ADVICE') return;
      expect(advice.receiver).toBeUndefined();
      expect(advice.predominant).toEqual(['C']);
      expect(advice.suggestions.map((s) => s.type)).toEqual(['STRUCTURE', 'TONE', 'LENGTH', 'DETAIL', 'CALL_TO_ACTION']);
    });

    it('uses the first colour for the advice and mentions the others', async () => {
      const advice = await service.advise('laura', { colors: ['D', 'I'] });

      expect(advice.kind).toBe('ADVICE');
      if (advice.kind !== 'ADVICE') return;
      const dOnly = await service.advise('laura', { colors: ['D'] });
      expect(dOnly.kind === 'ADVICE' && dOnly.suggestions).toEqual(advice.suggestions);
      expect(advice.notes.join(' ')).toMatch(/also leans I/i);
    });

    it('reads the style tension against the author profile', async () => {
      await applyPreset(profiles, 'laura', 'D');

      const advice = await service.advise('laura', { colors: ['S'] });

      expect(advice.kind === 'ADVICE' && advice.style).toMatchObject({ author: 'D', receiver: 'S', fit: 'clash' });
    });

    it('wins over a receiver name when both are given', async () => {
      await applyPreset(profiles, 'carlos', 'S');

      const advice = await service.advise('laura', { receiver: 'Carlos', colors: ['D'] });

      expect(advice.kind === 'ADVICE' && advice.predominant).toEqual(['D']);
      expect(advice.kind === 'ADVICE' && advice.receiver).toBeUndefined();
    });

    it('asks for a receiver or colours when neither is given or the colours are repeated or empty', async () => {
      await expect(service.advise('laura', {})).rejects.toBeInstanceOf(ValidationError);
      await expect(service.advise('laura', { colors: [] })).rejects.toBeInstanceOf(ValidationError);
      await expect(service.advise('laura', { colors: ['D', 'D'] })).rejects.toBeInstanceOf(ValidationError);
    });
  });
});

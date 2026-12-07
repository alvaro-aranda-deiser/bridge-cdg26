import { describe, expect, it } from 'vitest';
import { createAdviceAction, parseAdviceInput } from '../../src/coaching/controllers/advice-action';
import { CoachingService } from '../../src/coaching/services/coaching.service';
import { ProfileService } from '../../src/profile/services/profile.service';
import { AccessDeniedError, ValidationError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from '../profile/fakes';
import { applyPreset } from '../profile/presets';

function action() {
  const profiles = new ProfileService(
    new InMemoryProfileRepository(),
    new FakePersonDirectory([{ accountId: 'carlos', displayName: 'Carlos Vega' }]),
    () => new Date('2026-12-09T10:00:00Z'),
  );
  return { run: createAdviceAction(new CoachingService(profiles)), profiles };
}

describe('parseAdviceInput', () => {
  it('accepts a receiver name', () => {
    expect(parseAdviceInput({ receiver: 'Carlos' })).toEqual({ receiver: 'Carlos' });
  });

  it.each([
    ['D', ['D']],
    ['d, i', ['D', 'I']],
    ['Dominance and Influence', ['D', 'I']],
    ['S / C', ['S', 'C']],
    ['Steadiness Conscientiousness', ['S', 'C']],
  ])('reads the colours in %j', (colors, expected) => {
    expect(parseAdviceInput({ colors })).toEqual({ colors: expected });
  });

  it('keeps both when both are given', () => {
    expect(parseAdviceInput({ receiver: 'Carlos', colors: 'D' })).toEqual({ receiver: 'Carlos', colors: ['D'] });
  });

  it.each([[{}], [undefined], [{ colors: 'purple' }], [{ colors: '' }], [{ receiver: 5 }], [{ colors: 5 }]])(
    'rejects %j',
    (payload) => {
      expect(() => parseAdviceInput(payload)).toThrow(ValidationError);
    },
  );
});

describe('advice action', () => {
  it('denies calls without an invoking user', async () => {
    await expect(action().run({ receiver: 'Carlos' }, {})).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('answers with the advice for the invoking user', async () => {
    const { run, profiles } = action();
    await applyPreset(profiles, 'carlos', 'I');

    const result = await run({ receiver: 'Carlos' }, { principal: { accountId: 'laura' } });

    expect(result).toMatchObject({ kind: 'ADVICE', receiver: { accountId: 'carlos' } });
  });

  it('turns a bad input into a message the agent can explain', async () => {
    const result = await action().run({ receiver: '  ' }, { principal: { accountId: 'laura' } });

    expect(result).toHaveProperty('error');
  });

  it('answers from the colours when no receiver is named', async () => {
    const result = await action().run({ colors: 'C' }, { principal: { accountId: 'laura' } });

    expect(result).toMatchObject({ kind: 'ADVICE', predominant: ['C'] });
  });

  it('tells the agent, instead of failing, when the invoking user has no access to Bridge', async () => {
    const profiles = new ProfileService(
      new InMemoryProfileRepository(),
      new FakePersonDirectory([{ accountId: 'carlos', displayName: 'Carlos Vega' }]),
      () => new Date('2026-12-09T10:00:00Z'),
    );
    const run = createAdviceAction(new CoachingService(profiles), async () => {
      throw new AccessDeniedError('You do not have access to Bridge');
    });

    expect(await run({ receiver: 'Carlos' }, { principal: { accountId: 'laura' } })).toEqual({
      error: 'You do not have access to Bridge',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { createLogConsultationAction, parseLogInput } from '../../src/progress/controllers/log-consultation-action';
import { ProgressService } from '../../src/progress/services/progress.service';
import { AccessDeniedError, ValidationError } from '../../src/shared/domain/errors';
import { FakeReceiverNames, InMemoryConsultationRepository } from './fakes';

function build() {
  const repository = new InMemoryConsultationRepository();
  const service = new ProgressService(repository, new FakeReceiverNames(), () => new Date('2026-12-15T12:00:00Z'));
  return { repository, run: createLogConsultationAction(service) };
}

describe('parseLogInput', () => {
  it('reads suggestion types separated by commas or spaces, in any case', () => {
    expect(parseLogInput({ suggestions: 'tone, LENGTH detail' })).toMatchObject({ suggestions: ['TONE', 'LENGTH', 'DETAIL'] });
  });

  it('treats a missing or empty list as no changes needed', () => {
    expect(parseLogInput({}).suggestions).toEqual([]);
    expect(parseLogInput({ suggestions: '  ' }).suggestions).toEqual([]);
  });

  it('reads the receiver colour from a letter or a name', () => {
    expect(parseLogInput({ receiverColor: 's' }).receiverColor).toBe('S');
    expect(parseLogInput({ receiverColor: 'Dominance' }).receiverColor).toBe('D');
  });

  it.each([
    [{ suggestions: 'REWRITE' }],
    [{ suggestions: 5 }],
    [{ receiverColor: 'purple' }],
    [{ receiverAccountId: 5 }],
    [{ receiverAccountId: 'x'.repeat(200) }],
  ])('rejects %j', (payload) => {
    expect(() => parseLogInput(payload)).toThrow(ValidationError);
  });
});

describe('log-consultation action', () => {
  it('takes the author from the platform principal, never from the input', async () => {
    const { repository, run } = build();

    const result = await run({ suggestions: 'TONE', authorAccountId: 'spoofed' }, { principal: { accountId: 'real-user' } });

    expect(result).toEqual({ logged: true });
    expect(repository.all[0]?.authorAccountId).toBe('real-user');
  });

  it('refuses callers without an authenticated principal', async () => {
    const { run } = build();

    await expect(run({ suggestions: '' }, {})).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('explains a bad input to the agent instead of failing', async () => {
    const { repository, run } = build();

    const result = await run({ suggestions: 'REWRITE' }, { principal: { accountId: 'me' } });

    expect(result).toMatchObject({ error: expect.stringContaining('REWRITE') });
    expect(repository.all).toHaveLength(0);
  });

  it('records nothing and tells the agent when the invoking user has no access to Bridge', async () => {
    const { repository } = build();
    const run = createLogConsultationAction(
      new ProgressService(repository, new FakeReceiverNames(), () => new Date('2026-12-15T12:00:00Z')),
      async () => {
        throw new AccessDeniedError('You do not have access to Bridge');
      },
    );

    expect(await run({ suggestions: 'tone' }, { principal: { accountId: 'alice' } })).toEqual({
      error: 'You do not have access to Bridge',
    });
    expect(repository.all).toHaveLength(0);
  });
});

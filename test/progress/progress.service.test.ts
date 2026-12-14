import { describe, expect, it } from 'vitest';
import { ProgressService } from '../../src/progress/services/progress.service';
import { ValidationError } from '../../src/shared/domain/errors';
import { FakeReceiverNames, InMemoryConsultationRepository } from './fakes';

const NOW = new Date('2026-12-15T12:00:00Z');

function build(names: Record<string, string> = { marta: 'Marta Ruiz' }, avatars: Record<string, string> = {}) {
  const repository = new InMemoryConsultationRepository();
  const service = new ProgressService(repository, new FakeReceiverNames(names, avatars), () => NOW);
  return { repository, service };
}

describe('ProgressService.log', () => {
  it('records counters only: receiver, colour, suggestion types and the time', async () => {
    const { repository, service } = build();

    await service.log('me', { receiverAccountId: 'marta', receiverColor: 'S', suggestions: ['TONE', 'LENGTH'] });

    expect(repository.all).toEqual([
      {
        id: 'c1',
        authorAccountId: 'me',
        receiverAccountId: 'marta',
        receiverColor: 'S',
        suggestions: ['TONE', 'LENGTH'],
        createdAt: NOW,
      },
    ]);
  });

  it('accepts a message that needed no changes', async () => {
    const { repository, service } = build();

    await service.log('me', { suggestions: [] });

    expect(repository.all[0]?.suggestions).toEqual([]);
  });

  it('counts a repeated suggestion type once', async () => {
    const { repository, service } = build();

    await service.log('me', { suggestions: ['TONE', 'TONE'] });

    expect(repository.all[0]?.suggestions).toEqual(['TONE']);
  });

  it('rejects a suggestion type outside the closed set', async () => {
    const { service } = build();

    await expect(service.log('me', { suggestions: ['REWRITE' as never] })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('ProgressService.getProgress', () => {
  it('only ever uses the caller own consultations', async () => {
    const { service } = build();
    await service.log('me', { suggestions: [] });
    await service.log('other', { suggestions: ['TONE'] });
    await service.log('other', { suggestions: ['TONE'] });

    expect((await service.getProgress('me')).totalRequests).toBe(1);
    expect((await service.getProgress('nobody')).totalRequests).toBe(0);
  });

  it('puts display names on the improvement list and the congratulation', async () => {
    const { repository, service } = build({ marta: 'Marta Ruiz' }, { marta: 'https://avatar/marta.png' });
    const day = 24 * 60 * 60 * 1000;
    for (const [daysAgo, suggestions] of [[20, ['TONE', 'LENGTH']], [3, []], [2, []], [1, []]] as const) {
      repository.all.push({
        id: `x${daysAgo}`,
        authorAccountId: 'me',
        receiverAccountId: 'marta',
        receiverColor: 'S',
        suggestions: [...suggestions],
        createdAt: new Date(NOW.getTime() - daysAgo * day),
      });
    }

    const progress = await service.getProgress('me');

    expect(progress.improved[0]).toMatchObject({
      receiverAccountId: 'marta',
      displayName: 'Marta Ruiz',
      avatarUrl: 'https://avatar/marta.png',
    });
    expect(progress.congratulation).toMatchObject({ receiverAccountId: 'marta', displayName: 'Marta Ruiz', color: 'S' });
  });

  it('falls back to a neutral name when the person cannot be resolved', async () => {
    const { repository, service } = build({});
    repository.all.push({
      id: 'x',
      authorAccountId: 'me',
      receiverAccountId: 'gone',
      suggestions: [],
      createdAt: NOW,
    });

    const progress = await service.getProgress('me');

    expect(progress.totalRequests).toBe(1);
  });
});

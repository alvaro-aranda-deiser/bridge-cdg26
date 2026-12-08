import { describe, expect, it } from 'vitest';
import { registerProgressResolvers } from '../../src/progress/controllers/progress.resolver';
import { ProgressService } from '../../src/progress/services/progress.service';
import { AccessDeniedError } from '../../src/shared/domain/errors';
import { fakeAccess } from '../shared/fake-access';
import { FakeReceiverNames, InMemoryConsultationRepository } from './fakes';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(role: 'ADMIN' | 'USER' | 'NONE' = 'USER') {
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new ProgressService(
    new InMemoryConsultationRepository(),
    new FakeReceiverNames(),
    () => new Date('2026-12-15T12:00:00Z'),
  );
  registerProgressResolvers(resolver as never, service, fakeAccess({ role, isSiteAdmin: false, agentServiceDeskIds: [] }));
  return { handlers, service };
}

describe('progress resolvers', () => {
  it('denies anonymous callers', async () => {
    const { handlers } = register();

    await expect(handlers.get('getMyProgress')?.({ payload: {}, context: {} })).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('denies callers without access to Bridge', async () => {
    const { handlers } = register('NONE');

    await expect(handlers.get('getMyProgress')?.({ payload: {}, context: { accountId: 'alice' } })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it('only returns the caller own progress, whatever the payload says', async () => {
    const { handlers, service } = register();
    await service.log('alice', { suggestions: ['TONE'] });
    await service.log('bob', { suggestions: [] });
    await service.log('bob', { suggestions: [] });

    const alice = await handlers.get('getMyProgress')?.({ payload: { accountId: 'bob' }, context: { accountId: 'alice' } });

    expect(alice).toMatchObject({ totalRequests: 1 });
  });
});

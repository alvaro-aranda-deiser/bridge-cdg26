import { describe, expect, it } from 'vitest';
import { registerProfileResolvers } from '../../src/profile/controllers/profile.resolver';
import { ProfileService } from '../../src/profile/services/profile.service';
import type { RequestContext } from '../../src/shared/controllers/guards/require-user';
import { AccessDeniedError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from './fakes';
import { presetPoints } from './presets';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(authorize: (context: RequestContext | undefined) => Promise<string>, names?: Record<string, string>) {
  const repository = new InMemoryProfileRepository();
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new ProfileService(
    repository,
    new FakePersonDirectory([{ accountId: 'marta', displayName: 'Marta Ruiz' }]),
    () => new Date('2026-12-10T10:00:00Z'),
  );
  registerProfileResolvers(resolver as never, service, { authorize, ...(names ? { names } : {}) });
  return { handlers, repository };
}

const deny = async () => {
  throw new AccessDeniedError('no');
};

describe('profile resolvers authorization', () => {
  it('denies every resolver when the authorizer denies, whatever the payload', async () => {
    const { handlers } = register(deny);

    expect([...handlers.keys()].sort()).toEqual(['getProfile', 'listPeople', 'setMode', 'setTraits']);
    for (const handler of handlers.values()) {
      await expect(handler({ payload: { accountId: 'marta', mode: 'MANUAL', traits: {} }, context: {} })).rejects.toBeInstanceOf(
        AccessDeniedError,
      );
    }
  });

  it('can register under other names, for the customers screen', async () => {
    const { handlers } = register(async () => 'agent-1', {
      listPeople: 'listCustomers',
      getProfile: 'getCustomer',
      setTraits: 'setCustomerTraits',
      setMode: 'setCustomerMode',
    });

    expect([...handlers.keys()].sort()).toEqual(['getCustomer', 'listCustomers', 'setCustomerMode', 'setCustomerTraits']);
    expect(await handlers.get('listCustomers')?.({ payload: {}, context: {} })).toHaveLength(1);
  });

  it('records the authorized caller as the author of a change', async () => {
    const { handlers, repository } = register(async () => 'agent-1');

    await handlers.get('setMode')?.({ payload: { accountId: 'marta', mode: 'MANUAL' }, context: {} });
    await handlers.get('setTraits')?.({ payload: { accountId: 'marta', traits: presetPoints('D') }, context: {} });

    // The history is still stored, though no screen shows it.
    expect((await repository.listChanges('marta'))[0]?.author).toEqual({ type: 'user', accountId: 'agent-1' });
  });
});

import { describe, expect, it } from 'vitest';
import { registerProfileResolvers } from '../../src/profile/controllers/profile.resolver';
import { ProfileService } from '../../src/profile/services/profile.service';
import type { RequestContext } from '../../src/shared/controllers/guards/require-user';
import { AccessDeniedError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from './fakes';
import { presetPoints } from './presets';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(
  authorize: (context: RequestContext | undefined) => Promise<string>,
  names?: Record<string, string>,
  authorizeEdit?: (actor: string, target: string) => Promise<void>,
) {
  const repository = new InMemoryProfileRepository();
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new ProfileService(
    repository,
    new FakePersonDirectory([{ accountId: 'marta', displayName: 'Marta Ruiz' }]),
    () => new Date('2026-12-10T10:00:00Z'),
  );
  registerProfileResolvers(resolver as never, service, {
    authorize,
    ...(names ? { names } : {}),
    ...(authorizeEdit ? { authorizeEdit } : {}),
  });
  return { handlers, repository };
}

const deny = async () => {
  throw new AccessDeniedError('no');
};

describe('profile resolvers authorization', () => {
  it('denies every resolver when the authorizer denies, whatever the payload', async () => {
    const { handlers } = register(deny);

    expect([...handlers.keys()].sort()).toEqual(['getAssessment', 'getProfile', 'listPeople', 'scoreAssessment', 'setMode', 'setTraits']);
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
      getAssessment: 'getCustomerAssessment',
      scoreAssessment: 'scoreCustomerAssessment',
    });

    expect([...handlers.keys()].sort()).toEqual([
      'getCustomer',
      'getCustomerAssessment',
      'listCustomers',
      'scoreCustomerAssessment',
      'setCustomerMode',
      'setCustomerTraits',
    ]);
    const list = (await handlers.get('listCustomers')?.({ payload: {}, context: {} })) as { people: unknown[]; truncated: boolean };
    expect(list.people).toHaveLength(1);
    expect(list.truncated).toBe(false);
  });

  it('records the authorized caller as the author of a change', async () => {
    const { handlers, repository } = register(async () => 'agent-1');

    await handlers.get('setMode')?.({ payload: { accountId: 'marta', mode: 'MANUAL' }, context: {} });
    await handlers.get('setTraits')?.({ payload: { accountId: 'marta', traits: presetPoints('D') }, context: {} });

    // The history is still stored, though no screen shows it.
    expect((await repository.listChanges('marta'))[0]?.author).toEqual({ type: 'user', accountId: 'agent-1' });
  });

  it('asks who may change a particular person after the caller is accepted, and only for changes', async () => {
    const asked: [string, string][] = [];
    const { handlers, repository } = register(async () => 'user-1', undefined, async (actor, target) => {
      asked.push([actor, target]);
      if (actor !== target) throw new AccessDeniedError('only yourself');
    });

    await expect(handlers.get('setMode')?.({ payload: { accountId: 'marta', mode: 'MANUAL' }, context: {} })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
    await expect(
      handlers.get('setTraits')?.({ payload: { accountId: 'marta', traits: presetPoints('D') }, context: {} }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(asked).toEqual([
      ['user-1', 'marta'],
      ['user-1', 'marta'],
    ]);
    expect(await repository.listChanges('marta')).toEqual([]);
    // Reading is not a change.
    expect(await handlers.get('getProfile')?.({ payload: { accountId: 'marta' }, context: {} })).toBeDefined();
    expect(asked).toHaveLength(2);
  });

  it('serves the assessment without revealing which trait each statement measures', async () => {
    const { handlers } = register(async () => 'user-1');

    const questions = (await handlers.get('getAssessment')?.({ payload: {}, context: {} })) as {
      id: string;
      statements: Record<string, unknown>[];
    }[];

    expect(questions).toHaveLength(12);
    expect(Object.keys(questions[0]!.statements[0]!).sort()).toEqual(['id', 'text']);
  });

  it('scores the assessment only for someone the caller may change, and saves nothing', async () => {
    const asked: [string, string][] = [];
    const { handlers, repository } = register(async () => 'user-1', undefined, async (actor, target) => {
      asked.push([actor, target]);
      if (actor !== target) throw new AccessDeniedError('only yourself');
    });
    const questions = (await handlers.get('getAssessment')?.({ payload: {}, context: {} })) as {
      id: string;
      statements: { id: string }[];
    }[];
    const answers = questions.map((q) => ({ questionId: q.id, most: q.statements[0]!.id, least: q.statements[1]!.id }));

    await expect(handlers.get('scoreAssessment')?.({ payload: { accountId: 'marta', answers }, context: {} })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
    expect(asked).toEqual([['user-1', 'marta']]);
    expect(await repository.find('marta')).toBeUndefined();
  });
});

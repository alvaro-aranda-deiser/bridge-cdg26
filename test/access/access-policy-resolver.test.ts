import { describe, expect, it } from 'vitest';
import { registerAccessPolicyResolvers } from '../../src/access/controllers/access-policy.resolver';
import { AccessPolicyService } from '../../src/access/services/access-policy.service';
import type { Access } from '../../src/shared/domain/access';
import { AccessDeniedError, ValidationError } from '../../src/shared/domain/errors';
import { fakeAccess } from '../shared/fake-access';
import { FakeGroupDirectory, InMemoryAccessPolicyRepository } from './fakes';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(access: Access) {
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new AccessPolicyService(
    new InMemoryAccessPolicyRepository(),
    new FakeGroupDirectory([{ id: 'g1', name: 'staff' }]),
    () => new Date('2026-12-16T10:00:00Z'),
  );
  registerAccessPolicyResolvers(resolver as never, service, fakeAccess(access));
  return handlers;
}

type Caller = 'SITE_ADMIN' | 'BRIDGE_ADMIN' | 'USER' | 'NONE';
const as = (caller: Caller): Access => ({
  role: caller === 'SITE_ADMIN' || caller === 'BRIDGE_ADMIN' ? 'ADMIN' : caller,
  isSiteAdmin: caller === 'SITE_ADMIN',
  agentServiceDeskIds: ['1'],
});
const CONTEXT = { accountId: 'admin-1' };
const POLICY = { adminGroups: [], userGroups: [{ id: 'g1', name: 'staff' }] };

describe('access policy resolvers', () => {
  it('registers the three calls of the Access screen', () => {
    expect([...register(as('SITE_ADMIN')).keys()].sort()).toEqual(['getAccessPolicy', 'searchGroups', 'setAccessPolicy']);
  });

  it('lets Jira site admins read, change and search, recording them as the author', async () => {
    const handlers = register(as('SITE_ADMIN'));

    expect(await handlers.get('setAccessPolicy')?.({ payload: POLICY, context: CONTEXT })).toMatchObject({
      userGroups: [{ id: 'g1', name: 'staff' }],
      updatedBy: 'admin-1',
      updatedAt: '2026-12-16T10:00:00.000Z',
    });
    expect(await handlers.get('getAccessPolicy')?.({ payload: {}, context: CONTEXT })).toMatchObject({
      userGroups: [{ id: 'g1', name: 'staff' }],
    });
    expect(await handlers.get('searchGroups')?.({ payload: { query: 'sta' }, context: CONTEXT })).toEqual([
      { id: 'g1', name: 'staff' },
    ]);
  });

  it('denies every call to Bridge admins who are not site admins, to users, to people with no access and to anonymous callers', async () => {
    for (const role of ['BRIDGE_ADMIN', 'USER', 'NONE'] as const) {
      for (const [name, payload] of [
        ['getAccessPolicy', {}],
        ['setAccessPolicy', POLICY],
        ['searchGroups', { query: 'x' }],
      ] as const) {
        await expect(register(as(role)).get(name)?.({ payload, context: CONTEXT })).rejects.toBeInstanceOf(AccessDeniedError);
      }
    }
    await expect(register(as('SITE_ADMIN')).get('getAccessPolicy')?.({ payload: {}, context: {} })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it('rejects malformed payloads, after authorizing', async () => {
    const handlers = register(as('SITE_ADMIN'));

    await expect(handlers.get('setAccessPolicy')?.({ payload: { adminGroups: 'all' }, context: CONTEXT })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      handlers.get('setAccessPolicy')?.({ payload: { adminGroups: [{ id: 1 }], userGroups: [] }, context: CONTEXT }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(handlers.get('searchGroups')?.({ payload: {}, context: CONTEXT })).rejects.toBeInstanceOf(ValidationError);
  });
});

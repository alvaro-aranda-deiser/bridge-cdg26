import { describe, expect, it } from 'vitest';
import type { Access } from '../../src/shared/domain/access';
import {
  requireBridgeAdmin,
  requireBridgeUser,
  requireJsmAgent,
  requireSelfOrBridgeAdmin,
  requireSiteAdmin,
} from '../../src/shared/controllers/guards/access-guards';
import { AccessDeniedError } from '../../src/shared/domain/errors';
import { fakeAccess } from './fake-access';

const provider = (access: Access) => fakeAccess(access);
const as = (role: Access['role'], agentServiceDeskIds: string[] = []) =>
  provider({ role, isSiteAdmin: false, agentServiceDeskIds });
const siteAdmin = () => provider({ role: 'ADMIN', isSiteAdmin: true, agentServiceDeskIds: [] });

describe('requireBridgeUser', () => {
  it('lets admins and users through', async () => {
    await expect(requireBridgeUser(as('ADMIN'))).resolves.toBeUndefined();
    await expect(requireBridgeUser(as('USER'))).resolves.toBeUndefined();
  });

  it('denies someone with no access, even a JSM agent', async () => {
    await expect(requireBridgeUser(as('NONE', ['1']))).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe('requireBridgeAdmin', () => {
  it('lets a Bridge admin through', async () => {
    await expect(requireBridgeAdmin(as('ADMIN'))).resolves.toBeUndefined();
  });

  it('denies everyone else, even a JSM agent', async () => {
    await expect(requireBridgeAdmin(as('USER', ['1']))).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(requireBridgeAdmin(as('NONE'))).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe('requireSiteAdmin', () => {
  it('lets a Jira site admin through', async () => {
    await expect(requireSiteAdmin(siteAdmin())).resolves.toBeUndefined();
  });

  it('denies a Bridge admin who got there through a group, and everyone else', async () => {
    for (const role of ['ADMIN', 'USER', 'NONE'] as const) {
      await expect(requireSiteAdmin(as(role, ['1']))).rejects.toBeInstanceOf(AccessDeniedError);
    }
  });
});

describe('requireSelfOrBridgeAdmin', () => {
  it('lets an admin change anyone', async () => {
    await expect(requireSelfOrBridgeAdmin(as('ADMIN'), 'a', 'b')).resolves.toBeUndefined();
  });

  it('lets a user change only themself', async () => {
    await expect(requireSelfOrBridgeAdmin(as('USER'), 'a', 'a')).resolves.toBeUndefined();
    await expect(requireSelfOrBridgeAdmin(as('USER'), 'a', 'b')).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('denies someone with no access, even on their own profile', async () => {
    await expect(requireSelfOrBridgeAdmin(as('NONE'), 'a', 'a')).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe('requireJsmAgent', () => {
  it('lets an agent of at least one service desk through', async () => {
    await expect(requireJsmAgent(as('USER', ['1']))).resolves.toBeUndefined();
  });

  it('denies a Bridge admin who is not an agent: Bridge admin does not grant customer access', async () => {
    await expect(requireJsmAgent(as('ADMIN'))).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe('guards ask only for what they need', () => {
  // Each capability is a round trip to Jira, so a guard must not compute the others.
  it('role guards ask for the role alone', async () => {
    const access = as('USER', ['1']);
    await requireBridgeUser(access);
    await requireBridgeAdmin(as('ADMIN')).then(() => undefined);
    await requireSelfOrBridgeAdmin(access, 'a', 'a');

    expect(access.asked).toEqual(['role', 'role']);
  });

  it('the site admin guard asks only whether the caller is a site admin', async () => {
    const access = siteAdmin();
    await requireSiteAdmin(access);

    expect(access.asked).toEqual(['siteAdmin']);
  });

  it('the agent guard asks only for the service desks', async () => {
    const access = as('USER', ['1']);
    await requireJsmAgent(access);

    expect(access.asked).toEqual(['desks']);
  });
});

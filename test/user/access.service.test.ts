import { describe, expect, it } from 'vitest';
import { AccessService } from '../../src/user/services/access.service';
import { UpstreamError } from '../../src/shared/domain/errors';
import type { BridgeRole } from '../../src/shared/domain/access';

const admin = (value: boolean) => ({ isSiteAdmin: async () => value });
const desks = (ids: string[]) => ({ listAgentServiceDesks: async () => ids.map((id) => ({ id, projectKey: `K${id}` })) });
const groups = (role: BridgeRole) => ({ roleOfCaller: async () => role });
const failing = async () => {
  throw new UpstreamError('boom', 500);
};

describe('AccessService', () => {
  it('does not make a site admin a Bridge admin: only the groups decide the role', async () => {
    const access = await new AccessService(admin(true), desks(['10', '20']), groups('NONE')).getAccess();

    expect(access).toEqual({ role: 'NONE', isSiteAdmin: true, agentServiceDeskIds: ['10', '20'] });
  });

  it('does not make a Bridge admin through a group a site admin', async () => {
    const access = await new AccessService(admin(false), desks([]), groups('ADMIN')).getAccess();

    expect(access).toMatchObject({ role: 'ADMIN', isSiteAdmin: false });
  });

  it('gives everyone else the role their groups give them', async () => {
    for (const role of ['ADMIN', 'USER', 'NONE'] as const) {
      expect(await new AccessService(admin(false), desks([]), groups(role)).getAccess()).toEqual({
        role,
        isSiteAdmin: false,
        agentServiceDeskIds: [],
      });
    }
  });

  it('fails closed: a failing admin check does not make a site admin, but the groups still count', async () => {
    const access = await new AccessService({ isSiteAdmin: failing }, desks(['10']), groups('USER')).getAccess();

    expect(access).toEqual({ role: 'USER', isSiteAdmin: false, agentServiceDeskIds: ['10'] });
  });

  it('fails closed: a failing group lookup grants no access through groups, not even to a site admin', async () => {
    const broken = { roleOfCaller: failing };

    expect(await new AccessService(admin(false), desks([]), broken).getAccess()).toEqual({
      role: 'NONE',
      isSiteAdmin: false,
      agentServiceDeskIds: [],
    });
    expect(await new AccessService(admin(true), desks([]), broken).getAccess()).toMatchObject({
      role: 'NONE',
      isSiteAdmin: true,
    });
  });

  it('fails closed: a failing desk lookup grants no customer access and keeps the role', async () => {
    const access = await new AccessService(admin(true), { listAgentServiceDesks: failing }, groups('ADMIN')).getAccess();

    expect(access).toEqual({ role: 'ADMIN', isSiteAdmin: true, agentServiceDeskIds: [] });
  });

  it('answers each capability on its own, asking Jira only for that one', async () => {
    const calls: string[] = [];
    const service = new AccessService(
      { isSiteAdmin: async () => (calls.push('siteAdmin'), true) },
      { listAgentServiceDesks: async () => (calls.push('desks'), [{ id: '10', projectKey: 'K10' }]) },
      { roleOfCaller: async () => (calls.push('groups'), 'USER') },
    );

    expect(await service.getRole()).toBe('USER');
    expect(calls).toEqual(['groups']);
    expect(await service.isSiteAdmin()).toBe(true);
    expect(await service.getAgentServiceDeskIds()).toEqual(['10']);
    expect(calls).toEqual(['groups', 'siteAdmin', 'desks']);
  });

  it('fails closed on each capability on its own', async () => {
    const service = new AccessService({ isSiteAdmin: failing }, { listAgentServiceDesks: failing }, { roleOfCaller: failing });

    expect(await service.isSiteAdmin()).toBe(false);
    expect(await service.getAgentServiceDeskIds()).toEqual([]);
    expect(await service.getRole()).toBe('NONE');
  });
});

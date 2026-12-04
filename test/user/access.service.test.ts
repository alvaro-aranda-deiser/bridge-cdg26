import { describe, expect, it } from 'vitest';
import { AccessService } from '../../src/user/services/access.service';
import { UpstreamError } from '../../src/shared/domain/errors';

const admin = (value: boolean) => ({ isSiteAdmin: async () => value });
const desks = (ids: string[]) => ({ listAgentServiceDesks: async () => ids.map((id) => ({ id, projectKey: `K${id}` })) });
const failing = async () => {
  throw new UpstreamError('boom', 500);
};

describe('AccessService', () => {
  it('combines the site admin check and the service desks where the caller is an agent', async () => {
    const access = await new AccessService(admin(true), desks(['10', '20'])).getAccess();

    expect(access).toEqual({ isBridgeAdmin: true, agentServiceDeskIds: ['10', '20'] });
  });

  it('is a plain user when neither applies', async () => {
    expect(await new AccessService(admin(false), desks([])).getAccess()).toEqual({
      isBridgeAdmin: false,
      agentServiceDeskIds: [],
    });
  });

  it('fails closed: a failing admin check does not grant admin and does not hide the agent desks', async () => {
    const access = await new AccessService({ isSiteAdmin: failing }, desks(['10'])).getAccess();

    expect(access).toEqual({ isBridgeAdmin: false, agentServiceDeskIds: ['10'] });
  });

  it('fails closed: a failing desk lookup grants no customer access and keeps the admin result', async () => {
    const access = await new AccessService(admin(true), { listAgentServiceDesks: failing }).getAccess();

    expect(access).toEqual({ isBridgeAdmin: true, agentServiceDeskIds: [] });
  });
});

import { describe, expect, it } from 'vitest';
import type { Access } from '../../src/shared/domain/access';
import { requireBridgeAdmin, requireJsmAgent } from '../../src/shared/controllers/guards/access-guards';
import { AccessDeniedError } from '../../src/shared/domain/errors';

const provider = (access: Access) => ({ getAccess: async () => access });

describe('requireBridgeAdmin', () => {
  it('lets a site admin through', async () => {
    await expect(requireBridgeAdmin(provider({ isBridgeAdmin: true, agentServiceDeskIds: [] }))).resolves.toBeUndefined();
  });

  it('denies everyone else, even a JSM agent', async () => {
    await expect(requireBridgeAdmin(provider({ isBridgeAdmin: false, agentServiceDeskIds: ['1'] }))).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });
});

describe('requireJsmAgent', () => {
  it('lets an agent of at least one service desk through', async () => {
    await expect(requireJsmAgent(provider({ isBridgeAdmin: false, agentServiceDeskIds: ['1'] }))).resolves.toBeUndefined();
  });

  it('denies a site admin who is not an agent: Bridge admin does not grant customer access', async () => {
    await expect(requireJsmAgent(provider({ isBridgeAdmin: true, agentServiceDeskIds: [] }))).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });
});

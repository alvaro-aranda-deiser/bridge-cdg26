import { describe, expect, it } from 'vitest';
import { registerSettingsResolvers } from '../../src/settings/controllers/settings.resolver';
import { SettingsService } from '../../src/settings/services/settings.service';
import type { Access, AccessProvider } from '../../src/shared/domain/access';
import { AccessDeniedError, ValidationError } from '../../src/shared/domain/errors';
import { FakeSourceAvailability, InMemorySettingsRepository } from './fakes';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(access: Access) {
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new SettingsService(new InMemorySettingsRepository(), new FakeSourceAvailability(), () => new Date());
  const provider: AccessProvider = { getAccess: async () => access };
  registerSettingsResolvers(resolver as never, service, provider);
  return handlers;
}

const ADMIN: Access = { isBridgeAdmin: true, agentServiceDeskIds: [] };
const AGENT: Access = { isBridgeAdmin: false, agentServiceDeskIds: ['1'] };
const USER: Access = { isBridgeAdmin: false, agentServiceDeskIds: [] };

describe('settings resolvers authorization', () => {
  it('requires an authenticated user to read settings', async () => {
    const handlers = register(ADMIN);

    await expect(handlers.get('getSettings')?.({ payload: {}, context: {} })).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('lets any authenticated user read settings, for the header badge', async () => {
    for (const access of [ADMIN, AGENT, USER]) {
      const handlers = register(access);

      expect(await handlers.get('getSettings')?.({ payload: {}, context: { accountId: 'u' } })).toMatchObject({
        aiTuningEnabled: true,
      });
    }
  });

  it('lets site admins change AI tuning, recording them as the author', async () => {
    const handlers = register(ADMIN);

    const result = await handlers.get('setAiTuning')?.({ payload: { enabled: false }, context: { accountId: 'admin-1' } });

    expect(result).toMatchObject({ aiTuningEnabled: false, updatedBy: 'admin-1' });
  });

  it('denies changing AI tuning to JSM agents and ordinary users, and to anonymous callers', async () => {
    for (const access of [AGENT, USER]) {
      const handlers = register(access);

      await expect(
        handlers.get('setAiTuning')?.({ payload: { enabled: false }, context: { accountId: 'u' } }),
      ).rejects.toBeInstanceOf(AccessDeniedError);
    }
    await expect(register(ADMIN).get('setAiTuning')?.({ payload: { enabled: false }, context: {} })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it('rejects a payload that is not a boolean, after authorizing', async () => {
    const handlers = register(ADMIN);

    await expect(
      handlers.get('setAiTuning')?.({ payload: { enabled: 'yes' }, context: { accountId: 'admin-1' } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

import { describe, expect, it } from 'vitest';
import { registerSettingsResolvers } from '../../src/settings/controllers/settings.resolver';
import { SettingsService } from '../../src/settings/services/settings.service';
import type { Access } from '../../src/shared/domain/access';
import { AccessDeniedError, ValidationError } from '../../src/shared/domain/errors';
import { InMemorySettingsRepository } from './fakes';
import { fakeAccess } from '../shared/fake-access';


type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(access: Access) {
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const service = new SettingsService(new InMemorySettingsRepository(), () => new Date());
  registerSettingsResolvers(resolver as never, service, fakeAccess(access));
  return handlers;
}

const ADMIN: Access = { role: 'ADMIN', isSiteAdmin: false, agentServiceDeskIds: [] };
const AGENT: Access = { role: 'USER', isSiteAdmin: false, agentServiceDeskIds: ['1'] };
const USER: Access = { role: 'USER', isSiteAdmin: false, agentServiceDeskIds: [] };
const NOBODY: Access = { role: 'NONE', isSiteAdmin: false, agentServiceDeskIds: [] };

describe('settings resolvers authorization', () => {
  it('requires an authenticated user to read settings', async () => {
    const handlers = register(ADMIN);

    await expect(handlers.get('getSettings')?.({ payload: {}, context: {} })).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('denies reading settings to anyone without access to Bridge', async () => {
    const handlers = register(NOBODY);

    await expect(handlers.get('getSettings')?.({ payload: {}, context: { accountId: 'u' } })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it('lets any Bridge user read settings, for the header badge', async () => {
    for (const access of [ADMIN, AGENT, USER]) {
      const handlers = register(access);

      expect(await handlers.get('getSettings')?.({ payload: {}, context: { accountId: 'u' } })).toMatchObject({
        aiTuningEnabled: true,
      });
    }
  });

  it('lets site admins change AI analysis, recording them as the author', async () => {
    const handlers = register(ADMIN);

    const result = await handlers.get('setAiTuning')?.({ payload: { enabled: false }, context: { accountId: 'admin-1' } });

    expect(result).toMatchObject({ aiTuningEnabled: false, updatedBy: 'admin-1' });
  });

  it('denies changing AI analysis to JSM agents and ordinary users, and to anonymous callers', async () => {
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

  it('lets site admins connect a source', async () => {
    const handlers = register(ADMIN);

    const result = await handlers.get('setSourceEnabled')?.({
      payload: { sourceId: 'confluence-pages', enabled: true },
      context: { accountId: 'admin-1' },
    });

    const statuses = (result as { sources: { id: string; status: string }[] }).sources.map((source) => [source.id, source.status]);
    expect(statuses).toEqual([
      ['jira-comments', 'CONNECTED'],
      ['jsm-comments', 'NOT_CONNECTED'],
      ['confluence-pages', 'CONNECTED'],
      ['loom-transcripts', 'NOT_CONNECTED'],
    ]);
  });

  it('denies connecting a source to JSM agents, ordinary users and anonymous callers', async () => {
    const payload = { sourceId: 'confluence-pages', enabled: true };
    for (const access of [AGENT, USER]) {
      await expect(
        register(access).get('setSourceEnabled')?.({ payload, context: { accountId: 'u' } }),
      ).rejects.toBeInstanceOf(AccessDeniedError);
    }
    await expect(register(ADMIN).get('setSourceEnabled')?.({ payload, context: {} })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it('rejects an unknown source or a bad payload when connecting, after authorizing', async () => {
    const handlers = register(ADMIN);
    const context = { accountId: 'admin-1' };

    await expect(
      handlers.get('setSourceEnabled')?.({ payload: { sourceId: 'slack', enabled: true }, context }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      handlers.get('setSourceEnabled')?.({ payload: { sourceId: 'jsm-comments', enabled: 'yes' }, context }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(handlers.get('setSourceEnabled')?.({ payload: undefined, context })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

import { describe, expect, it } from 'vitest';
import { registerAnalysisResolvers } from '../../src/analysis/controllers/analysis.resolver';
import { AnalysisService } from '../../src/analysis/services/analysis.service';
import { ProfileService } from '../../src/profile/services/profile.service';
import { SettingsService } from '../../src/settings/services/settings.service';
import type { Access, AccessProvider } from '../../src/shared/domain/access';
import { AccessDeniedError } from '../../src/shared/domain/errors';
import { FakePersonDirectory, InMemoryProfileRepository } from '../profile/fakes';
import { FakeSourceAvailability, InMemorySettingsRepository } from '../settings/fakes';
import { FakeAnalyzer, FakeDirectory, FakeLease, FakeQueue, InMemoryAnalysisState } from './fakes';

type Handler = (request: { payload: unknown; context: { accountId?: string } }) => Promise<unknown>;

function register(access: Access) {
  const handlers = new Map<string, Handler>();
  const resolver = { define: (name: string, handler: Handler) => handlers.set(name, handler) };
  const queue = new FakeQueue();
  const now = () => new Date('2026-12-05T10:00:00Z');
  const service = new AnalysisService({
    settings: new SettingsService(new InMemorySettingsRepository(), new FakeSourceAvailability(), now),
    profiles: new ProfileService(new InMemoryProfileRepository(), new FakePersonDirectory([]), now),
    directory: new FakeDirectory([]),
    sources: [],
    analyzer: new FakeAnalyzer(),
    state: new InMemoryAnalysisState(),
    lease: new FakeLease(),
    queue,
    now,
    sleep: async () => undefined,
    newRunId: () => 'run',
  });
  const provider: AccessProvider = { getAccess: async () => access };
  registerAnalysisResolvers(resolver as never, service, provider);
  return { handlers, queue };
}

const ADMIN: Access = { isBridgeAdmin: true, agentServiceDeskIds: [] };
const AGENT: Access = { isBridgeAdmin: false, agentServiceDeskIds: ['1'] };
const USER: Access = { isBridgeAdmin: false, agentServiceDeskIds: [] };

describe('analysis resolvers authorization', () => {
  for (const name of ['getAnalysisStatus', 'runAnalysisNow']) {
    it(`${name} requires an authenticated user`, async () => {
      const { handlers } = register(ADMIN);

      await expect(handlers.get(name)?.({ payload: {}, context: {} })).rejects.toBeInstanceOf(AccessDeniedError);
    });

    it(`${name} is denied to everyone who is not a site admin, agents included`, async () => {
      for (const access of [AGENT, USER]) {
        const { handlers, queue } = register(access);

        await expect(handlers.get(name)?.({ payload: {}, context: { accountId: 'u' } })).rejects.toBeInstanceOf(
          AccessDeniedError,
        );
        expect(queue.enqueued).toBe(0);
      }
    });
  }

  it('lets a site admin ask for a run and read the last result', async () => {
    const { handlers, queue } = register(ADMIN);

    expect(await handlers.get('runAnalysisNow')?.({ payload: {}, context: { accountId: 'admin' } })).toEqual({
      queued: true,
    });
    expect(queue.enqueued).toBe(1);
    expect(await handlers.get('getAnalysisStatus')?.({ payload: {}, context: { accountId: 'admin' } })).toEqual({
      lastRun: null,
    });
  });
});

import type { AnalysisStatusDto, RunAnalysisResponse } from '@contracts/analysis/analysis';
import type Resolver from '@forge/resolver';
import { requireBridgeAdmin } from '../../shared/controllers/guards/access-guards';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { AccessProvider } from '../../shared/domain/access';
import type { AnalysisService } from '../services/analysis.service';

/**
 * Inbound adapter for the Settings screen. Both calls are for Bridge admins only, checked here in the
 * backend whatever the UI shows: running the analysis spends Graph and LLM budget.
 */
export function registerAnalysisResolvers(resolver: Resolver, service: AnalysisService, access: AccessProvider): void {
  resolver.define('getAnalysisStatus', async (request): Promise<AnalysisStatusDto> => {
    requireUser(request.context);
    await requireBridgeAdmin(access);
    const last = await service.lastRun();
    return {
      lastRun: last
        ? {
            status: last.status,
            startedAt: last.startedAt.toISOString(),
            finishedAt: last.finishedAt.toISOString(),
            subjects: last.subjects,
            texts: last.texts,
            textsRead: last.textsRead,
            failures: last.failures,
          }
        : null,
    };
  });

  resolver.define('runAnalysisNow', async (request): Promise<RunAnalysisResponse> => {
    const accountId = requireUser(request.context);
    await requireBridgeAdmin(access);
    await service.requestRun(accountId);
    return { queued: true };
  });
}

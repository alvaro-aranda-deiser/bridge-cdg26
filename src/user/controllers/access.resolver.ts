import type { AccessResponse } from '@contracts/user/access';
import type Resolver from '@forge/resolver';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { AccessService } from '../services/access.service';

/**
 * Inbound adapter: tells the Custom UI which tabs to show, or that the caller has no access at all. Only a hint:
 * every resolver checks again, so it answers any signed-in user, including those without access.
 */
export function registerAccessResolver(resolver: Resolver, service: AccessService): void {
  resolver.define('getAccess', async (request): Promise<AccessResponse> => {
    const accountId = requireUser(request.context);
    const access = await service.getAccess();
    return { accountId, role: access.role, isSiteAdmin: access.isSiteAdmin, isJsmAgent: access.agentServiceDeskIds.length > 0 };
  });
}

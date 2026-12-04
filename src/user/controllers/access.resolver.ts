import type { AccessResponse } from '@contracts/user/access';
import type Resolver from '@forge/resolver';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { AccessService } from '../services/access.service';

/** Inbound adapter: tells the Custom UI which tabs to show. Only a hint: every resolver checks again. */
export function registerAccessResolver(resolver: Resolver, service: AccessService): void {
  resolver.define('getAccess', async (request): Promise<AccessResponse> => {
    requireUser(request.context);
    const access = await service.getAccess();
    return { isBridgeAdmin: access.isBridgeAdmin, isJsmAgent: access.agentServiceDeskIds.length > 0 };
  });
}

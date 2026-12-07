import type { ProgressDto } from '@contracts/progress/progress';
import type Resolver from '@forge/resolver';
import { requireBridgeUser } from '../../shared/controllers/guards/access-guards';
import type { AccessProvider } from '../../shared/domain/access';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { ProgressService } from '../services/progress.service';
import { toProgressDto } from './dto';

/** Inbound adapter: "My progress" is the caller's own. The payload is ignored on purpose. */
export function registerProgressResolvers(resolver: Resolver, service: ProgressService, access: AccessProvider): void {
  resolver.define('getMyProgress', async (request): Promise<ProgressDto> => {
    const accountId = requireUser(request.context);
    await requireBridgeUser(access);
    return toProgressDto(await service.getProgress(accountId));
  });
}

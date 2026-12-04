import type { ProgressDto } from '@contracts/progress/progress';
import type Resolver from '@forge/resolver';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { ProgressService } from '../services/progress.service';
import { toProgressDto } from './dto';

/** Inbound adapter: "My progress" is the caller's own. The payload is ignored on purpose. */
export function registerProgressResolvers(resolver: Resolver, service: ProgressService): void {
  resolver.define('getMyProgress', async (request): Promise<ProgressDto> => {
    const accountId = requireUser(request.context);
    return toProgressDto(await service.getProgress(accountId));
  });
}

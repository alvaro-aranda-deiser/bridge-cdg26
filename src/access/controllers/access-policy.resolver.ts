import type { AccessPolicyDto, GroupDto } from '@contracts/access/access-policy';
import type Resolver from '@forge/resolver';
import { requireSiteAdmin } from '../../shared/controllers/guards/access-guards';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { AccessProvider } from '../../shared/domain/access';
import type { AccessPolicyService } from '../services/access-policy.service';
import { parseSearchGroups, parseSetAccessPolicy, toAccessPolicyDto, toGroupDto } from './dto';

/** Inbound adapter for the Access admin page. Every call is for Jira site admins only, checked here whatever the UI shows. */
export function registerAccessPolicyResolvers(resolver: Resolver, service: AccessPolicyService, access: AccessProvider): void {
  resolver.define('getAccessPolicy', async (request): Promise<AccessPolicyDto> => {
    requireUser(request.context);
    await requireSiteAdmin(access);
    return toAccessPolicyDto(await service.getPolicy());
  });

  resolver.define('setAccessPolicy', async (request): Promise<AccessPolicyDto> => {
    const accountId = requireUser(request.context);
    await requireSiteAdmin(access);
    return toAccessPolicyDto(await service.setPolicy(parseSetAccessPolicy(request.payload), accountId));
  });

  resolver.define('searchGroups', async (request): Promise<GroupDto[]> => {
    requireUser(request.context);
    await requireSiteAdmin(access);
    return (await service.searchGroups(parseSearchGroups(request.payload).query)).map(toGroupDto);
  });
}

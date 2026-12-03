import type { PersonRowDto, ProfileDetailDto } from '@contracts/profile/profile';
import type Resolver from '@forge/resolver';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { ProfileService } from '../services/profile.service';
import { parseApplyPreset, parseGetProfile, parseListPeople, parseSetTrait, toPersonRowDto, toProfileDetailDto } from './dto';

/** Inbound adapter: People list, profile detail and manual trait adjustment. */
export function registerProfileResolvers(resolver: Resolver, service: ProfileService): void {
  resolver.define('listPeople', async (request): Promise<PersonRowDto[]> => {
    requireUser(request.context);
    const rows = await service.listPeople(parseListPeople(request.payload));
    return rows.map(toPersonRowDto);
  });

  resolver.define('getProfile', async (request): Promise<ProfileDetailDto> => {
    requireUser(request.context);
    const { accountId } = parseGetProfile(request.payload);
    return toProfileDetailDto(await service.getProfile(accountId));
  });

  resolver.define('setTrait', async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = requireUser(request.context);
    const { accountId, trait, value } = parseSetTrait(request.payload);
    const detail = await service.setTrait(accountId, trait, value, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });

  resolver.define('applyPreset', async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = requireUser(request.context);
    const { accountId, color } = parseApplyPreset(request.payload);
    const detail = await service.applyPreset(accountId, color, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });
}

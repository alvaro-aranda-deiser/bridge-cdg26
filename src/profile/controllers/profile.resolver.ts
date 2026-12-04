import type { PersonRowDto, ProfileDetailDto } from '@contracts/profile/profile';
import type Resolver from '@forge/resolver';
import { type RequestContext, requireUser } from '../../shared/controllers/guards/require-user';
import type { ProfileService } from '../services/profile.service';
import {
  parseApplyPreset,
  parseGetProfile,
  parseListPeople,
  parseSetTrait,
  toPersonRowDto,
  toProfileDetailDto,
} from './dto';

type ResolverName = 'listPeople' | 'getProfile' | 'setTrait' | 'applyPreset';

export interface ProfileResolverOptions {
  /** Decides whether the caller may use these resolvers and returns their accountId. Defaults to "any signed-in user". */
  readonly authorize?: (context: RequestContext | undefined) => Promise<string>;
  /** Registers the resolvers under other names, so the same code can serve another kind of subject (customers). */
  readonly names?: Partial<Record<ResolverName, string>>;
}

/** Inbound adapter: list, detail, manual trait adjustment and example profiles for one kind of subject. */
export function registerProfileResolvers(
  resolver: Resolver,
  service: ProfileService,
  options: ProfileResolverOptions = {},
): void {
  const authorize = options.authorize ?? (async (context: RequestContext | undefined) => requireUser(context));
  const name = (key: ResolverName): string => options.names?.[key] ?? key;

  resolver.define(name('listPeople'), async (request): Promise<PersonRowDto[]> => {
    await authorize(request.context);
    const rows = await service.listPeople(parseListPeople(request.payload));
    return rows.map(toPersonRowDto);
  });

  resolver.define(name('getProfile'), async (request): Promise<ProfileDetailDto> => {
    await authorize(request.context);
    const { accountId } = parseGetProfile(request.payload);
    return toProfileDetailDto(await service.getProfile(accountId));
  });

  resolver.define(name('setTrait'), async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = await authorize(request.context);
    const { accountId, trait, value } = parseSetTrait(request.payload);
    const detail = await service.setTrait(accountId, trait, value, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });

  resolver.define(name('applyPreset'), async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = await authorize(request.context);
    const { accountId, color } = parseApplyPreset(request.payload);
    const detail = await service.applyPreset(accountId, color, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });
}

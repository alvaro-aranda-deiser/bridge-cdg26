import type {
  AssessmentQuestionDto,
  AssessmentResultDto,
  PeopleListDto,
  ProfileDetailDto,
} from '@contracts/profile/profile';
import type Resolver from '@forge/resolver';
import { type RequestContext, requireUser } from '../../shared/controllers/guards/require-user';
import type { ProfileService } from '../services/profile.service';
import {
  parseGetProfile,
  parseListPeople,
  parseScoreAssessment,
  parseSetMode,
  parseSetTraits,
  toAssessmentQuestionDtos,
  toPersonRowDto,
  toProfileDetailDto,
} from './dto';

type ResolverName = 'listPeople' | 'getProfile' | 'setTraits' | 'setMode' | 'getAssessment' | 'scoreAssessment';

export interface ProfileResolverOptions {
  /** Decides whether the caller may use these resolvers and returns their accountId. Defaults to "any signed-in user". */
  readonly authorize?: (context: RequestContext | undefined) => Promise<string>;
  /**
   * Decides whether the caller may change this particular subject, after `authorize` accepted them. Defaults to
   * "whoever `authorize` accepted".
   */
  readonly authorizeEdit?: (actorAccountId: string, targetAccountId: string) => Promise<void>;
  /** Registers the resolvers under other names, so the same code can serve another kind of subject (customers). */
  readonly names?: Partial<Record<ResolverName, string>>;
}

/** Inbound adapter: list, detail, switching between automatic and manual mode, and manual adjustment of one kind of subject. */
export function registerProfileResolvers(
  resolver: Resolver,
  service: ProfileService,
  options: ProfileResolverOptions = {},
): void {
  const authorize = options.authorize ?? (async (context: RequestContext | undefined) => requireUser(context));
  const name = (key: ResolverName): string => options.names?.[key] ?? key;

  resolver.define(name('listPeople'), async (request): Promise<PeopleListDto> => {
    await authorize(request.context);
    const { rows, truncated } = await service.browsePeople(parseListPeople(request.payload));
    return { people: rows.map(toPersonRowDto), truncated };
  });

  resolver.define(name('getProfile'), async (request): Promise<ProfileDetailDto> => {
    await authorize(request.context);
    const { accountId } = parseGetProfile(request.payload);
    return toProfileDetailDto(await service.getProfile(accountId));
  });

  resolver.define(name('setTraits'), async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = await authorize(request.context);
    const { accountId, traits } = parseSetTraits(request.payload);
    await options.authorizeEdit?.(actorAccountId, accountId);
    const detail = await service.setTraits(accountId, traits, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });

  resolver.define(name('setMode'), async (request): Promise<ProfileDetailDto> => {
    const actorAccountId = await authorize(request.context);
    const { accountId, mode } = parseSetMode(request.payload);
    await options.authorizeEdit?.(actorAccountId, accountId);
    const detail = await service.setMode(accountId, mode, { type: 'user', accountId: actorAccountId });
    return toProfileDetailDto(detail);
  });

  resolver.define(name('getAssessment'), async (request): Promise<AssessmentQuestionDto[]> => {
    await authorize(request.context);
    return toAssessmentQuestionDtos(service.assessmentQuestions());
  });

  // Scores the answers for the editor to review; nothing is saved here, and the answers are never kept.
  resolver.define(name('scoreAssessment'), async (request): Promise<AssessmentResultDto> => {
    const actorAccountId = await authorize(request.context);
    const { accountId, answers } = parseScoreAssessment(request.payload);
    await options.authorizeEdit?.(actorAccountId, accountId);
    return { traits: await service.scoreAssessment(accountId, answers) };
  });
}

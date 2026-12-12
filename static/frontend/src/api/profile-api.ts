import type {
  AssessmentAnswerDto,
  AssessmentQuestionDto,
  AssessmentResultDto,
  ListPeopleRequest,
  PersonRowDto,
  ProfileDetailDto,
  ProfileMode,
  SetTraitsRequest,
} from '@contracts/profile/profile';
import type { AccessResponse } from '@contracts/user/access';
import { invoke } from '@forge/bridge';

type ResolverNames = Record<
  'listPeople' | 'getProfile' | 'setTraits' | 'setMode' | 'getAssessment' | 'scoreAssessment',
  string
>;

export interface ProfileApi {
  listPeople(request?: ListPeopleRequest): Promise<PersonRowDto[]>;
  getProfile(accountId: string): Promise<ProfileDetailDto>;
  /** Saves all twelve traits at once, in points that add up to 200. Only works while the profile is in manual mode. */
  setTraits(request: SetTraitsRequest): Promise<ProfileDetailDto>;
  /** Switches a profile between automatic (the analysis builds it) and manual (set by hand, never analysed). */
  setMode(accountId: string, mode: ProfileMode): Promise<ProfileDetailDto>;
  /** The questions of the self-assessment. */
  getAssessment(): Promise<AssessmentQuestionDto[]>;
  /** Turns the answers into traits to review. Nothing is saved: the editor saves them with `setTraits`. */
  scoreAssessment(accountId: string, answers: AssessmentAnswerDto[]): Promise<AssessmentResultDto>;
}

/**
 * Typed wrappers over one set of profile resolvers. `invoke` widens its result, so each call narrows it once, here.
 * The backend checks permissions on every call; the UI only decides what to show.
 */
function createProfileApi(names: ResolverNames): ProfileApi {
  return {
    listPeople: (request = {}) => invoke<PersonRowDto[]>(names.listPeople, { ...request }) as Promise<PersonRowDto[]>,
    getProfile: (accountId) => invoke<ProfileDetailDto>(names.getProfile, { accountId }) as Promise<ProfileDetailDto>,
    setTraits: (request) => invoke<ProfileDetailDto>(names.setTraits, { ...request }) as Promise<ProfileDetailDto>,
    setMode: (accountId, mode) => invoke<ProfileDetailDto>(names.setMode, { accountId, mode }) as Promise<ProfileDetailDto>,
    getAssessment: () => invoke<AssessmentQuestionDto[]>(names.getAssessment) as Promise<AssessmentQuestionDto[]>,
    scoreAssessment: (accountId, answers) =>
      invoke<AssessmentResultDto>(names.scoreAssessment, { accountId, answers }) as Promise<AssessmentResultDto>,
  };
}

export const peopleApi = createProfileApi({
  listPeople: 'listPeople',
  getProfile: 'getProfile',
  setTraits: 'setTraits',
  setMode: 'setMode',
  getAssessment: 'getAssessment',
  scoreAssessment: 'scoreAssessment',
});

const customersApi = createProfileApi({
  listPeople: 'listCustomers',
  getProfile: 'getCustomer',
  setTraits: 'setCustomerTraits',
  setMode: 'setCustomerMode',
  getAssessment: 'getCustomerAssessment',
  scoreAssessment: 'scoreCustomerAssessment',
});

export function getAccess(): Promise<AccessResponse> {
  return invoke<AccessResponse>('getAccess') as Promise<AccessResponse>;
}

/** The customers of one JSM project: the same resolvers, always narrowed to that project's key. */
export function customersApiForProject(projectKey: string): ProfileApi {
  return { ...customersApi, listPeople: (request = {}) => customersApi.listPeople({ ...request, scope: projectKey }) };
}

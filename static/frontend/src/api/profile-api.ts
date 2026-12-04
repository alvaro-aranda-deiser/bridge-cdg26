import type {
  ApplyPresetRequest,
  ListPeopleRequest,
  PersonRowDto,
  ProfileDetailDto,
  SetTraitRequest,
} from '@contracts/profile/profile';
import type { AccessResponse } from '@contracts/user/access';
import { invoke } from '@forge/bridge';

type ResolverNames = Record<'listPeople' | 'getProfile' | 'setTrait' | 'applyPreset', string>;

export interface ProfileApi {
  listPeople(request?: ListPeopleRequest): Promise<PersonRowDto[]>;
  getProfile(accountId: string): Promise<ProfileDetailDto>;
  setTrait(request: SetTraitRequest): Promise<ProfileDetailDto>;
  applyPreset(request: ApplyPresetRequest): Promise<ProfileDetailDto>;
}

/**
 * Typed wrappers over one set of profile resolvers. `invoke` widens its result, so each call narrows it once, here.
 * The backend checks permissions on every call; the UI only decides what to show.
 */
function createProfileApi(names: ResolverNames): ProfileApi {
  return {
    listPeople: (request = {}) => invoke<PersonRowDto[]>(names.listPeople, { ...request }) as Promise<PersonRowDto[]>,
    getProfile: (accountId) => invoke<ProfileDetailDto>(names.getProfile, { accountId }) as Promise<ProfileDetailDto>,
    setTrait: (request) => invoke<ProfileDetailDto>(names.setTrait, { ...request }) as Promise<ProfileDetailDto>,
    applyPreset: (request) => invoke<ProfileDetailDto>(names.applyPreset, { ...request }) as Promise<ProfileDetailDto>,
  };
}

export const peopleApi = createProfileApi({
  listPeople: 'listPeople',
  getProfile: 'getProfile',
  setTrait: 'setTrait',
  applyPreset: 'applyPreset',
});

export const customersApi = createProfileApi({
  listPeople: 'listCustomers',
  getProfile: 'getCustomer',
  setTrait: 'setCustomerTrait',
  applyPreset: 'applyCustomerPreset',
});

export function getAccess(): Promise<AccessResponse> {
  return invoke<AccessResponse>('getAccess') as Promise<AccessResponse>;
}

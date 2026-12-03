import type {
  ApplyPresetRequest,
  ListPeopleRequest,
  PersonRowDto,
  ProfileDetailDto,
  SetTraitRequest,
} from '@contracts/profile/profile';
import { invoke } from '@forge/bridge';

/** Typed wrappers over the profile resolvers. `invoke` widens its result, so each call narrows it once, here. */
export function listPeople(request: ListPeopleRequest = {}): Promise<PersonRowDto[]> {
  return invoke<PersonRowDto[]>('listPeople', { ...request }) as Promise<PersonRowDto[]>;
}

export function getProfile(accountId: string): Promise<ProfileDetailDto> {
  return invoke<ProfileDetailDto>('getProfile', { accountId }) as Promise<ProfileDetailDto>;
}

export function setTrait(request: SetTraitRequest): Promise<ProfileDetailDto> {
  return invoke<ProfileDetailDto>('setTrait', { ...request }) as Promise<ProfileDetailDto>;
}

export function applyPreset(request: ApplyPresetRequest): Promise<ProfileDetailDto> {
  return invoke<ProfileDetailDto>('applyPreset', { ...request }) as Promise<ProfileDetailDto>;
}

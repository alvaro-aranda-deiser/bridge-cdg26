import type { AccessPolicyDto, GroupDto, SetAccessPolicyRequest } from '@contracts/access/access-policy';
import { invoke } from '@forge/bridge';

/** Typed wrappers over the access resolvers. Only Bridge admins can call them; the backend enforces it. */
export function getAccessPolicy(): Promise<AccessPolicyDto> {
  return invoke<AccessPolicyDto>('getAccessPolicy') as Promise<AccessPolicyDto>;
}

export function setAccessPolicy(request: SetAccessPolicyRequest): Promise<AccessPolicyDto> {
  return invoke<AccessPolicyDto>('setAccessPolicy', { ...request }) as Promise<AccessPolicyDto>;
}

export function searchGroups(query: string): Promise<GroupDto[]> {
  return invoke<GroupDto[]>('searchGroups', { query }) as Promise<GroupDto[]>;
}

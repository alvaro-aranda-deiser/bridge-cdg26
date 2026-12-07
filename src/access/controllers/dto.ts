import type { AccessPolicyDto, GroupDto, SearchGroupsRequest, SetAccessPolicyRequest } from '@contracts/access/access-policy';
import { ValidationError } from '../../shared/domain/errors';
import type { AccessPolicy, Group } from '../services/domain/access-policy';

function parseGroupList(value: unknown, label: string): GroupDto[] {
  if (!Array.isArray(value)) throw new ValidationError(`${label} must be a list of groups`);
  return value.map((item: unknown) => {
    const { id, name } = (item ?? {}) as { id?: unknown; name?: unknown };
    if (typeof id !== 'string' || typeof name !== 'string') throw new ValidationError(`Every group in ${label} needs an id and a name`);
    return { id, name };
  });
}

export function parseSetAccessPolicy(payload: unknown): SetAccessPolicyRequest {
  const { adminGroups, userGroups } = (payload ?? {}) as { adminGroups?: unknown; userGroups?: unknown };
  return { adminGroups: parseGroupList(adminGroups, 'adminGroups'), userGroups: parseGroupList(userGroups, 'userGroups') };
}

export function parseSearchGroups(payload: unknown): SearchGroupsRequest {
  const query = (payload as { query?: unknown } | undefined)?.query;
  if (typeof query !== 'string') throw new ValidationError('query must be text');
  return { query };
}

const toGroupDto = (group: Group): GroupDto => ({ id: group.id, name: group.name });

export function toAccessPolicyDto(policy: AccessPolicy): AccessPolicyDto {
  return {
    adminGroups: policy.adminGroups.map(toGroupDto),
    userGroups: policy.userGroups.map(toGroupDto),
    ...(policy.updatedBy ? { updatedBy: policy.updatedBy } : {}),
    ...(policy.updatedAt ? { updatedAt: policy.updatedAt.toISOString() } : {}),
  };
}

export { toGroupDto };

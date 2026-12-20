import type { BridgeRole } from '../../../shared/domain/access';
import { ValidationError } from '../../../shared/domain/errors';

/** A Jira group, kept by its id (names can be renamed) and with the name it had when it was chosen. */
export interface Group {
  readonly id: string;
  readonly name: string;
}

/**
 * Who may use Bridge: the role comes only from these groups, and nobody gets in until a group is listed. Jira site
 * admins are not special here, but only they edit the policy (on the Jira admin page), so it can always be fixed.
 */
export interface AccessPolicy {
  readonly adminGroups: readonly Group[];
  readonly userGroups: readonly Group[];
  readonly updatedBy?: string;
  readonly updatedAt?: Date;
}

export const EMPTY_POLICY: AccessPolicy = { adminGroups: [], userGroups: [] };

export const MAX_GROUPS_PER_LIST = 20;

/** Admin wins over user: a member of both kinds of group is an admin. */
export function roleFor(policy: AccessPolicy, memberOf: readonly string[]): BridgeRole {
  const ids = new Set(memberOf);
  if (policy.adminGroups.some((group) => ids.has(group.id))) return 'ADMIN';
  if (policy.userGroups.some((group) => ids.has(group.id))) return 'USER';
  return 'NONE';
}

/** Trims, drops repeats (by id) and rejects malformed groups or too many of them. */
export function normalizeGroups(groups: readonly Group[], label: string): Group[] {
  const byId = new Map<string, Group>();
  for (const group of groups) {
    const id = typeof group?.id === 'string' ? group.id.trim() : '';
    const name = typeof group?.name === 'string' ? group.name.trim() : '';
    if (id === '' || name === '') throw new ValidationError(`Every ${label} group needs an id and a name`);
    byId.set(id, { id, name });
  }
  if (byId.size > MAX_GROUPS_PER_LIST) {
    throw new ValidationError(`At most ${MAX_GROUPS_PER_LIST} ${label} groups`);
  }
  return [...byId.values()];
}

/** Names of the group every Jira administrator belongs to (the name depends on the site and its age). */
function isAdministratorsGroup(name: string): boolean {
  const lower = name.toLowerCase();
  return lower === 'jira-administrators' || lower === 'administrators' || lower.startsWith('jira-admins');
}

/**
 * The group of the organization administrators. They can administer the site without being in the Jira
 * administrators group, so Bridge treats them as admins too. Its name does not carry the site name.
 */
function isOrgAdminsGroup(name: string): boolean {
  return name.toLowerCase() === 'org-admins';
}

/** The group Jira keeps with all the users of the site. */
function isAllUsersGroup(name: string): boolean {
  return name.toLowerCase().startsWith('jira-users');
}

/**
 * What Bridge starts with, so it works without setting anything up: the Jira administrators group and the
 * organization administrators run it, and the group of all Jira users may use it. An admin can change all of it on
 * the Access page.
 *
 * Jira names its default groups after the site (`jira-admins-acme`), and the group picker can also list those of
 * other sites. Knowing the site's name, only the groups ending in it, or the older ones with no site name, count,
 * and the site's own group wins. Without the name (the lookup failed) the first match is taken.
 */
export function pickDefaultGroups(
  candidates: readonly Group[],
  siteName?: string,
): { adminGroups: Group[]; userGroups: Group[] } {
  const suffix = siteName ? `-${siteName.toLowerCase()}` : undefined;
  const pick = (matches: (name: string) => boolean): Group[] => {
    const found = candidates.filter((group) => matches(group.name));
    if (!suffix) return found.slice(0, 1);
    const own = found.filter((group) => group.name.toLowerCase().endsWith(suffix));
    const older = found.filter((group) => OLDER_NAMES.has(group.name.toLowerCase()));
    return [...own, ...older].slice(0, 1);
  };
  const orgAdmins = candidates.filter((group) => isOrgAdminsGroup(group.name)).slice(0, 1);
  return { adminGroups: [...pick(isAdministratorsGroup), ...orgAdmins], userGroups: pick(isAllUsersGroup) };
}

/** Default group names from before Jira put the site name in them. */
const OLDER_NAMES = new Set(['jira-administrators', 'administrators', 'jira-users']);

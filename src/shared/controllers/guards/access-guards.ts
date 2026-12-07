import type { AccessProvider } from '../../domain/access';
import { AccessDeniedError } from '../../domain/errors';

/** Guard: the caller must be a Bridge user or admin. Everyone else cannot use Bridge at all. */
export async function requireBridgeUser(access: AccessProvider): Promise<void> {
  if ((await access.getAccess()).role === 'NONE') {
    throw new AccessDeniedError('You do not have access to Bridge');
  }
}

/** Guard: Bridge admins only (Jira site admins and members of a Bridge admin group). Being a JSM agent does not grant it. */
export async function requireBridgeAdmin(access: AccessProvider): Promise<void> {
  if ((await access.getAccess()).role !== 'ADMIN') {
    throw new AccessDeniedError('Only Bridge admins can do this');
  }
}

/** Guard: Jira site admins only. A Bridge admin through a group does not count: they cannot decide who runs Bridge. */
export async function requireSiteAdmin(access: AccessProvider): Promise<void> {
  if (!(await access.getAccess()).isSiteAdmin) {
    throw new AccessDeniedError('Only Jira administrators can do this');
  }
}

/** Guard: admins change any profile; ordinary Bridge users only their own. */
export async function requireSelfOrBridgeAdmin(
  access: AccessProvider,
  actorAccountId: string,
  targetAccountId: string,
): Promise<void> {
  const { role } = await access.getAccess();
  if (role === 'ADMIN') return;
  if (role === 'USER' && actorAccountId === targetAccountId) return;
  throw new AccessDeniedError(role === 'USER' ? 'You can only change your own profile' : 'You do not have access to Bridge');
}

/** Guard: the caller must be an agent of at least one JSM service desk. Being a site admin does not grant it. */
export async function requireJsmAgent(access: AccessProvider): Promise<void> {
  if ((await access.getAccess()).agentServiceDeskIds.length === 0) {
    throw new AccessDeniedError('Only JSM agents can do this');
  }
}

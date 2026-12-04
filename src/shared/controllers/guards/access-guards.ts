import type { AccessProvider } from '../../domain/access';
import { AccessDeniedError } from '../../domain/errors';

/** Guard: only site administrators (Bridge admins). Being a JSM agent does not grant it. */
export async function requireBridgeAdmin(access: AccessProvider): Promise<void> {
  if (!(await access.getAccess()).isBridgeAdmin) {
    throw new AccessDeniedError('Only Bridge admins can do this');
  }
}

/** Guard: the caller must be an agent of at least one JSM service desk. Being a site admin does not grant it. */
export async function requireJsmAgent(access: AccessProvider): Promise<void> {
  if ((await access.getAccess()).agentServiceDeskIds.length === 0) {
    throw new AccessDeniedError('Only JSM agents can do this');
  }
}

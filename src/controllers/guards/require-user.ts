import { AccessDeniedError } from '../../services/domain/errors';

export interface RequestContext {
  readonly accountId?: string | undefined;
}

/** Guard: the request must come from an authenticated Atlassian user. Returns their accountId. */
export function requireUser(context: RequestContext | undefined): string {
  const accountId = context?.accountId;
  if (!accountId) {
    throw new AccessDeniedError('Authentication required');
  }
  return accountId;
}

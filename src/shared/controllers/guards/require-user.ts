import { AccessDeniedError } from '../../domain/errors';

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

export interface PrincipalContext {
  readonly principal?: { readonly accountId?: string | undefined } | undefined;
}

/** Guard for Rovo actions, where the invoking user arrives as `context.principal`. Returns their accountId. */
export function requirePrincipal(context: PrincipalContext | undefined): string {
  const accountId = context?.principal?.accountId;
  if (!accountId) {
    throw new AccessDeniedError('Authentication required');
  }
  return accountId;
}

import api from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import { IdentityRefusedError, type RunContext } from '../services/domain/analysis';

/** What every Teamwork Graph source shares: one way to call it as a person, and one way to read a refusal. */

/** The Graph returns at most 25 items per page. */
export const PAGE_SIZE = 25;

export interface Connection<T> {
  edges?: { node: T | null }[];
  pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
}

export interface GraphResponse {
  data?: Record<string, Connection<Record<string, unknown>> | null>;
  errors?: { message: string }[];
}

/**
 * Calls the Graph as the person in `context`: it only returns what that person may see, and a missing scope
 * returns nothing without an error. A refusal of that identity is raised as {@link IdentityRefusedError}.
 */
export async function queryTeamworkGraph(
  context: RunContext,
  query: string,
  variables: Record<string, unknown>,
): Promise<GraphResponse> {
  let response;
  try {
    response = await api.asUser(context.actingAs).requestTeamworkGraph(query, variables);
  } catch (error) {
    // Forge refuses to act as someone who may not be impersonated (IMPERSONATED_USER_UNAUTHORIZED and similar).
    if (error instanceof Error && isIdentityRefusal(error.message)) throw new IdentityRefusedError(error.message);
    throw error;
  }
  if (response.status === 401 || response.status === 403) {
    throw new IdentityRefusedError(`Teamwork Graph answered ${response.status}`);
  }
  if (!response.ok) throw new UpstreamError(`Teamwork Graph answered ${response.status}`, response.status);
  const body = (await response.json()) as GraphResponse;
  if (body.errors?.length) {
    const message = body.errors.map((e) => e.message).join('; ').slice(0, 300);
    if (isIdentityRefusal(message)) throw new IdentityRefusedError(message);
    throw new UpstreamError(`Teamwork Graph: ${message}`);
  }
  return body;
}

/** Messages that mean "this person's identity may not be used", as opposed to an outage or a transient check. */
export function isIdentityRefusal(message: string): boolean {
  if (/temporarily/i.test(message)) return false;
  return /not permitted to query|impersonat|unauthori[sz]ed|forbidden|consent/i.test(message);
}

/** The Graph names people by ARI (`ari:cloud:identity::user/<accountId>`), and Jira by account id. */
export function userAri(accountId: string): string {
  return `ari:cloud:identity::user/${accountId}`;
}

export function isSameAccount(graphUserId: string | null | undefined, accountId: string): boolean {
  return typeof graphUserId === 'string' && graphUserId.endsWith(accountId);
}

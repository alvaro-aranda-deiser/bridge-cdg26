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

/** The Graph limits how fast one installation may ask and sometimes fails for a moment. Reads are spaced out, and a refused one waits and tries again. */
const MIN_GAP_MS = 300;
const RATE_LIMIT_RETRIES = 4;
const RATE_LIMIT_BASE_WAIT_MS = 3_000;
let lastCallAt = 0;

export function isRateLimit(message: string): boolean {
  return /rate limit|answered 429/i.test(message);
}

/** The Graph says "retry after a short delay" when its permission service blinks; the same wait fixes it. */
export function isRetryable(message: string): boolean {
  return isRateLimit(message) || /temporarily unavailable|retry after/i.test(message);
}

/** 3 s, 6 s, 12 s, 24 s: long enough for the Graph's window to clear, short enough for one run. */
export function rateLimitWaitMs(attempt: number): number {
  return RATE_LIMIT_BASE_WAIT_MS * 2 ** attempt;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Calls the Graph as the person in `context`: it only returns what that person may see, and a missing scope
 * returns nothing without an error. A refusal of that identity is raised as {@link IdentityRefusedError}.
 */
export async function queryTeamworkGraph(
  context: RunContext,
  query: string,
  variables: Record<string, unknown>,
): Promise<GraphResponse> {
  for (let attempt = 0; ; attempt += 1) {
    const wait = lastCallAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await pause(wait);
    lastCallAt = Date.now();
    try {
      return await callTeamworkGraph(context, query, variables);
    } catch (error) {
      if (!(error instanceof Error) || !isRetryable(error.message) || attempt >= RATE_LIMIT_RETRIES) throw error;
      await pause(rateLimitWaitMs(attempt));
    }
  }
}

async function callTeamworkGraph(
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
    const message = body.errors.map((e) => e.message).join('; ').slice(0, 900);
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

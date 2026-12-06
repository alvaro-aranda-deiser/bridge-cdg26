import api from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import {
  IdentityRefusedError,
  type ReadRequest,
  type RunContext,
  type TextItem,
  type TextPage,
} from '../services/domain/analysis';
import type { TextSourcePort } from '../services/ports/analysis.ports';

/**
 * Jira comments through the Teamwork Graph. There is no curated query for "comments written by a person", so
 * a page is one page (up to 25) of the work items the person reported, is assigned to, or viewed in the last
 * 30 days, and every comment of those items that the person wrote. Reads as the user in {@link RunContext.actingAs}: the Graph only
 * returns what that user may see, and a missing scope returns nothing, without an error.
 *
 * Limitation: a comment on someone else's item is seen only while the person's view of it is still recent
 * (about 30 days). The same item can come up in several phases; processed ids stop it being analysed twice.
 */
const PAGE_SIZE = 25;
/** Safety net for a work item with a huge comment thread. */
const MAX_COMMENT_PAGES = 4;
const DAY_MS = 86_400_000;
const FAR_PAST = 'P3650D';

type Phase = 'reported' | 'assigned' | 'viewed';

const PHASES: readonly Phase[] = ['reported', 'assigned', 'viewed'];

/** The Graph keeps "viewed" for about 30 days, so this phase only reaches recent activity. */
const VIEWED_WINDOW = 'P30D';

const WORK_ITEM_FIELD: Record<Phase, string> = {
  reported: 'atlassianUserReportedJiraWorkItems',
  assigned: 'atlassianUserAssignedJiraWorkItems',
  viewed: 'atlassianUserWorkItems',
};

/** Extra arguments of the work item query: only the viewed phase goes through the role-based query. */
const PHASE_ARGUMENTS: Record<Phase, string> = {
  reported: '',
  assigned: '',
  viewed: `roles: [VIEWED], since: "${VIEWED_WINDOW}", `,
};

interface Connection<T> {
  edges?: { node: T | null }[];
  pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
}

interface GraphResponse {
  data?: Record<string, Connection<Record<string, unknown>> | null>;
  errors?: { message: string }[];
}

interface CommentNode {
  id?: string;
  createdAt?: string;
  content?: string | null;
  author?: { id?: string | null } | null;
}

function workItemsQuery(phase: Phase): string {
  return `query bridge_workItems($userId: ID!, $after: String) {
    ${WORK_ITEM_FIELD[phase]}(userId: $userId, ${PHASE_ARGUMENTS[phase]}first: ${PAGE_SIZE}, after: $after) {
      edges { node { ... on JiraWorkItem { id } } }
      pageInfo { hasNextPage endCursor }
    }
  }`;
}

const COMMENTS_QUERY = `query bridge_comments($id: ID!, $since: String!, $after: String) {
  jiraWorkItemComments(id: $id, since: $since, first: ${PAGE_SIZE}, after: $after) {
    edges { node { ... on JiraWorkItemComment { id createdAt content author { id } } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

interface PageCursor {
  readonly phase: Phase;
  readonly after?: string;
}

function decodeCursor(cursor: string | undefined): PageCursor {
  if (!cursor) return { phase: 'reported' };
  try {
    const parsed = JSON.parse(cursor) as PageCursor;
    const phase = PHASES.find((candidate) => candidate === parsed.phase) ?? 'reported';
    return { phase, ...(parsed.after ? { after: parsed.after } : {}) };
  } catch {
    return { phase: 'reported' };
  }
}

/** The `since` argument is an ISO-8601 duration back from now, not a date. */
export function sinceDuration(since: Date | undefined, now: Date): string {
  if (!since) return FAR_PAST;
  const days = Math.max(1, Math.ceil((now.getTime() - since.getTime()) / DAY_MS) + 1);
  return `P${days}D`;
}

/** Comment bodies may come as plain text or as an Atlassian document (JSON): this returns the text either way. */
export function plainText(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith('{')) return trimmed;
  try {
    const parts: string[] = [];
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return;
      const record = node as { text?: unknown; content?: unknown };
      if (typeof record.text === 'string') parts.push(record.text);
      if (Array.isArray(record.content)) record.content.forEach(walk);
    };
    walk(JSON.parse(trimmed));
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  } catch {
    return trimmed;
  }
}

export class GraphJiraCommentsSource implements TextSourcePort {
  readonly id = 'jira-comments';

  constructor(private readonly now: () => Date = () => new Date()) {}

  async readPage(context: RunContext, request: ReadRequest): Promise<TextPage> {
    const position = decodeCursor(request.cursor);
    const userId = `ari:cloud:identity::user/${request.subjectId}`;
    const since = sinceDuration(request.since, this.now());

    const workItems = await this.query(context, workItemsQuery(position.phase), {
      userId,
      ...(position.after ? { after: position.after } : {}),
    });
    const connection = workItems.data?.[WORK_ITEM_FIELD[position.phase]];
    const itemIds = (connection?.edges ?? []).flatMap((edge) => {
      const id = edge.node?.id;
      return typeof id === 'string' ? [id] : [];
    });

    const items: TextItem[] = [];
    for (const itemId of itemIds) {
      items.push(...(await this.commentsBy(context, request.subjectId, itemId, since)));
    }

    const next = connection?.pageInfo;
    if (next?.hasNextPage && next.endCursor) {
      return { items, nextCursor: JSON.stringify({ phase: position.phase, after: next.endCursor }) };
    }
    const following = PHASES[PHASES.indexOf(position.phase) + 1];
    return following ? { items, nextCursor: JSON.stringify({ phase: following }) } : { items };
  }

  private async commentsBy(context: RunContext, subjectId: string, workItemId: string, since: string): Promise<TextItem[]> {
    const texts: TextItem[] = [];
    let after: string | undefined;
    for (let page = 0; page < MAX_COMMENT_PAGES; page += 1) {
      const response = await this.query(context, COMMENTS_QUERY, { id: workItemId, since, ...(after ? { after } : {}) });
      const connection = response.data?.jiraWorkItemComments;
      for (const edge of connection?.edges ?? []) {
        const comment = edge.node as CommentNode | null;
        if (!comment?.id || !comment.content || !comment.author?.id) continue;
        if (!comment.author.id.endsWith(subjectId)) continue;
        const body = plainText(comment.content);
        if (!body) continue;
        texts.push({
          textId: comment.id,
          authorId: subjectId,
          createdAt: comment.createdAt ? new Date(comment.createdAt) : this.now(),
          text: body,
        });
      }
      const info = connection?.pageInfo;
      if (!info?.hasNextPage || !info.endCursor) break;
      after = info.endCursor;
    }
    return texts;
  }

  private async query(context: RunContext, query: string, variables: Record<string, unknown>): Promise<GraphResponse> {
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
}

/** Messages that mean "this person's identity may not be used", as opposed to an outage or a transient check. */
export function isIdentityRefusal(message: string): boolean {
  if (/temporarily/i.test(message)) return false;
  return /not permitted to query|impersonat|unauthori[sz]ed|forbidden|consent/i.test(message);
}

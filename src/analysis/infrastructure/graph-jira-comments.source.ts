import {
  type ReadRequest,
  type RunContext,
  type TextItem,
  type TextPage,
  WEIGHT_COMMENT,
} from '../services/domain/analysis';
import { plainText, sinceDuration } from '../services/domain/text-extract';
import type { ServiceProjectsPort, TextSourcePort } from '../services/ports/analysis.ports';
import { PAGE_SIZE, isSameAccount, queryTeamworkGraph, userAri } from './teamwork-graph';

/**
 * Jira comments through the Teamwork Graph. There is no curated query for "comments written by a person", so
 * a page is one page (up to 25) of the work items the person reported, is assigned to, or viewed in the last
 * 30 days, and every comment of those items that the person wrote.
 *
 * One class serves two sources, told apart by the kind of project the work item is in: `standard` reads every
 * project except service projects, `service` reads only service projects (Jira Service Management). The Graph
 * does not say what project a work item is in, so the project key in its key is matched against the service
 * projects.
 *
 * Limitation: a comment on someone else's item is seen only while the person's view of it is still recent
 * (about 30 days). The same item can come up in several phases; processed ids stop it being analysed twice.
 */
export type ProjectKind = 'standard' | 'service';

/** Safety net for a work item with a huge comment thread. */
const MAX_COMMENT_PAGES = 4;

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

interface CommentNode {
  id?: string;
  createdAt?: string;
  content?: string | null;
  author?: { id?: string | null } | null;
}

interface WorkItemNode {
  id?: string;
  key?: string;
}

function workItemsQuery(phase: Phase): string {
  return `query bridge_workItems($userId: ID!, $after: String) {
    ${WORK_ITEM_FIELD[phase]}(userId: $userId, ${PHASE_ARGUMENTS[phase]}first: ${PAGE_SIZE}, after: $after) {
      edges { node { ... on JiraWorkItem { id key } } }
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

/** `MKT-12` belongs to project `MKT`. */
export function projectKeyOf(workItemKey: string): string {
  const dash = workItemKey.lastIndexOf('-');
  return dash > 0 ? workItemKey.slice(0, dash) : workItemKey;
}

export class GraphJiraCommentsSource implements TextSourcePort {
  constructor(
    readonly id: string,
    private readonly kind: ProjectKind,
    private readonly projects: ServiceProjectsPort,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async readPage(context: RunContext, request: ReadRequest): Promise<TextPage> {
    const position = decodeCursor(request.cursor);
    const since = sinceDuration(request.since, this.now());
    const serviceKeys = await this.projects.listServiceProjectKeys();

    const workItems = await queryTeamworkGraph(context, workItemsQuery(position.phase), {
      userId: userAri(request.subjectId),
      ...(position.after ? { after: position.after } : {}),
    });
    const connection = workItems.data?.[WORK_ITEM_FIELD[position.phase]];
    const itemIds = (connection?.edges ?? []).flatMap((edge) => {
      const node = edge.node as WorkItemNode | null;
      if (typeof node?.id !== 'string') return [];
      const isService = typeof node.key === 'string' && serviceKeys.has(projectKeyOf(node.key));
      return isService === (this.kind === 'service') ? [node.id] : [];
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
      const response = await queryTeamworkGraph(context, COMMENTS_QUERY, { id: workItemId, since, ...(after ? { after } : {}) });
      const connection = response.data?.jiraWorkItemComments;
      for (const edge of connection?.edges ?? []) {
        const comment = edge.node as CommentNode | null;
        if (!comment?.id || !comment.content || !isSameAccount(comment.author?.id, subjectId)) continue;
        const body = plainText(comment.content);
        if (!body) continue;
        texts.push({
          textId: comment.id,
          authorId: subjectId,
          createdAt: comment.createdAt ? new Date(comment.createdAt) : this.now(),
          text: body,
          weight: WEIGHT_COMMENT,
        });
      }
      const info = connection?.pageInfo;
      if (!info?.hasNextPage || !info.endCursor) break;
      after = info.endCursor;
    }
    return texts;
  }
}

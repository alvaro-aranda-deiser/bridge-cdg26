import { SOURCE_IDS } from '../../settings/services/domain/source';
import {
  IdentityRefusedError,
  type ReadRequest,
  type RunContext,
  type TextItem,
  type TextPage,
  pageWeight,
} from '../services/domain/analysis';
import { htmlToText, plainText, sinceDuration } from '../services/domain/text-extract';
import type { TextSourcePort } from '../services/ports/analysis.ports';
import { PAGE_SIZE, isSameAccount, queryTeamworkGraph, userAri } from './teamwork-graph';

/**
 * Confluence pages through the Teamwork Graph: the pages the person created (`atlassianUserContent`, role
 * CREATED), one page of 25 per read. Each page then gets its editors from `confluencePageContributors`, which
 * sets how much it weighs: half a comment when nobody else edited it, a quarter when others did. Reads as the
 * person in {@link RunContext.actingAs}, so it only sees pages that person may see.
 */
const PAGES_QUERY = `query bridge_pages($userId: ID!, $since: String!, $after: String) {
  atlassianUserContent(userId: $userId, roles: [CREATED], since: $since, first: ${PAGE_SIZE}, after: $after) {
    edges { node { ... on ConfluencePage {
      id createdAt author { id }
      content { atlasDocFormat { value } storage { value } }
    } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const EDITORS_QUERY = `query bridge_editors($id: ID!) {
  confluencePageContributors(id: $id, first: ${PAGE_SIZE}) {
    edges { node { ... on AtlassianUser { accountId } } }
  }
}`;

interface PageNode {
  id?: string;
  createdAt?: string;
  author?: { id?: string | null } | null;
  content?: { atlasDocFormat?: { value?: string | null } | null; storage?: { value?: string | null } | null } | null;
}

export class GraphConfluencePagesSource implements TextSourcePort {
  readonly id = SOURCE_IDS.confluencePages;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async readPage(context: RunContext, request: ReadRequest): Promise<TextPage> {
    const response = await queryTeamworkGraph(context, PAGES_QUERY, {
      userId: userAri(request.subjectId),
      since: sinceDuration(request.since, this.now()),
      ...(request.cursor ? { after: request.cursor } : {}),
    });
    const connection = response.data?.atlassianUserContent;

    const items: TextItem[] = [];
    for (const edge of connection?.edges ?? []) {
      const page = edge.node as PageNode | null;
      if (!page?.id || (page.author?.id && !isSameAccount(page.author.id, request.subjectId))) continue;
      const text = this.bodyOf(page);
      if (!text) continue;
      items.push({
        textId: page.id,
        authorId: request.subjectId,
        createdAt: page.createdAt ? new Date(page.createdAt) : this.now(),
        text,
        weight: pageWeight(request.subjectId, await this.editorsOf(context, page.id)),
      });
    }

    const info = connection?.pageInfo;
    return info?.hasNextPage && info.endCursor ? { items, nextCursor: info.endCursor } : { items };
  }

  /** The Atlassian document form first, the storage (XHTML) form when that one is missing. */
  private bodyOf(page: PageNode): string {
    const atlas = page.content?.atlasDocFormat?.value;
    if (atlas) {
      const text = plainText(atlas);
      if (text) return text;
    }
    const storage = page.content?.storage?.value;
    return storage ? htmlToText(storage) : '';
  }

  /**
   * Account ids of everyone who edited the page, or `undefined` when the Graph could not say: the weight is then
   * the cautious one. A refusal of the identity is not swallowed.
   */
  private async editorsOf(context: RunContext, pageId: string): Promise<string[] | undefined> {
    try {
      const response = await queryTeamworkGraph(context, EDITORS_QUERY, { id: pageId });
      const edges = response.data?.confluencePageContributors?.edges ?? [];
      return edges.flatMap((edge) => {
        const accountId = (edge.node as { accountId?: string } | null)?.accountId;
        return typeof accountId === 'string' ? [accountId] : [];
      });
    } catch (error) {
      if (error instanceof IdentityRefusedError) throw error;
      console.warn('Could not read the editors of a page:', error instanceof Error ? error.message : error);
      return undefined;
    }
  }
}

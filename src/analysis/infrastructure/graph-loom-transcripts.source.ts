import { SOURCE_IDS } from '../../settings/services/domain/source';
import {
  type ReadRequest,
  type RunContext,
  type TextItem,
  type TextPage,
  WEIGHT_LOOM_TRANSCRIPT,
} from '../services/domain/analysis';
import { type LoomPhrase, ownTranscriptText } from '../services/domain/loom-transcript';
import type { TextSourcePort } from '../services/ports/analysis.ports';
import { PAGE_SIZE, isSameAccount, queryTeamworkGraph, userAri } from './teamwork-graph';

/**
 * Transcripts of the Loom videos a person recorded, through the Teamwork Graph (`atlassianUserCreatedLoomVideos`),
 * one page of 25 per read. A video is one text that weighs as much as a comment. Only the transcript is read: the
 * Graph gives no audio or video. Meetings with several named speakers are dropped (see {@link ownTranscriptText}).
 * The query has no `since`, so older videos are filtered here. Reads as the person in {@link RunContext.actingAs}.
 */
const VIDEOS_QUERY = `query bridge_loom($userId: ID!, $after: String) {
  atlassianUserCreatedLoomVideos(userId: $userId, first: ${PAGE_SIZE}, after: $after) {
    edges { node { ... on LoomVideo {
      id createdAt archived owner { id }
      transcript { phrases { speakerName ts value } }
    } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

interface VideoNode {
  id?: string;
  createdAt?: string;
  archived?: boolean;
  owner?: { id?: string | null } | null;
  transcript?: { phrases?: LoomPhrase[] | null } | null;
}

export class GraphLoomTranscriptsSource implements TextSourcePort {
  readonly id = SOURCE_IDS.loomTranscripts;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async readPage(context: RunContext, request: ReadRequest): Promise<TextPage> {
    const response = await queryTeamworkGraph(context, VIDEOS_QUERY, {
      userId: userAri(request.subjectId),
      ...(request.cursor ? { after: request.cursor } : {}),
    });
    const connection = response.data?.atlassianUserCreatedLoomVideos;

    const items: TextItem[] = [];
    for (const edge of connection?.edges ?? []) {
      const video = edge.node as VideoNode | null;
      if (!video?.id || video.archived) continue;
      if (video.owner?.id && !isSameAccount(video.owner.id, request.subjectId)) continue;
      const createdAt = video.createdAt ? new Date(video.createdAt) : this.now();
      if (request.since && createdAt < request.since) continue;
      const text = ownTranscriptText(video.transcript?.phrases);
      if (!text) continue;
      items.push({ textId: video.id, authorId: request.subjectId, createdAt, text, weight: WEIGHT_LOOM_TRANSCRIPT });
    }

    const info = connection?.pageInfo;
    return info?.hasNextPage && info.endCursor ? { items, nextCursor: info.endCursor } : { items };
  }
}

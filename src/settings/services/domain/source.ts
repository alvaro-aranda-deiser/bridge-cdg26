export type SourceStatus = 'CONNECTED' | 'NOT_CONNECTED';

/** Ids of the text sources Bridge can read. The analysis sources use the same ids. */
export const SOURCE_IDS = {
  jiraComments: 'jira-comments',
  jsmComments: 'jsm-comments',
  confluencePages: 'confluence-pages',
  loomTranscripts: 'loom-transcripts',
} as const;

export interface SourceDefinition {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

/** Text Bridge can learn from: what people write, and the transcript of Loom videos. Audio, video and gestures are never read. */
export const SOURCE_CATALOG: readonly SourceDefinition[] = [
  { id: SOURCE_IDS.jiraComments, name: 'Jira comments', detail: 'Work items in every project except service projects' },
  { id: SOURCE_IDS.jsmComments, name: 'Jira Service Management comments', detail: 'Requests in service projects, from customers and agents' },
  { id: SOURCE_IDS.confluencePages, name: 'Confluence pages', detail: 'Pages the person created; they weigh less than a comment' },
  { id: SOURCE_IDS.loomTranscripts, name: 'Loom video transcripts', detail: 'What the person says in videos they recorded; a video counts like a comment' },
];

/** What is read until an admin connects other sources. */
export const DEFAULT_ENABLED_SOURCES: readonly string[] = [SOURCE_IDS.jiraComments];

export function isKnownSource(sourceId: string): boolean {
  return SOURCE_CATALOG.some((source) => source.id === sourceId);
}

export interface SourceInfo extends SourceDefinition {
  /** CONNECTED means an admin allowed Bridge to read it; NOT_CONNECTED sources are skipped by every analysis run. */
  readonly status: SourceStatus;
}

export type SourceStatus = 'CONNECTED' | 'NOT_CONNECTED';

export interface SourceDefinition {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

/** Written text Bridge can learn from. Voice, video and gestures are never analysed: Loom means transcripts only. */
export const SOURCE_CATALOG: readonly SourceDefinition[] = [
  { id: 'jira-comments', name: 'Jira comments', detail: 'Work items in every project' },
  { id: 'jsm-comments', name: 'Jira Service Management comments', detail: 'Requests from customers and agents' },
  { id: 'confluence-comments', name: 'Confluence comments', detail: 'Pages and live docs' },
  { id: 'slack', name: 'Slack', detail: 'Conversations in public channels' },
  { id: 'teams', name: 'Microsoft Teams', detail: 'Chats and channel messages' },
  { id: 'loom', name: 'Loom', detail: 'Video transcripts (text only)' },
];

export interface SourceInfo extends SourceDefinition {
  readonly status: SourceStatus;
}

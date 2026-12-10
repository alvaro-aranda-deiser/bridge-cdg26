/** Vocabulary of the automated analysis. Pure types and constants, no platform code. */

/** One piece of written text by one person. It lives in memory only while it is analysed: it is never stored. */
export interface TextItem {
  /** Identifies the text inside its source, so it is never counted twice. */
  readonly textId: string;
  readonly authorId: string;
  readonly createdAt: Date;
  readonly text: string;
  /** How much this text counts, in comments: a comment is {@link WEIGHT_COMMENT}, a page less. */
  readonly weight: number;
}

/** How much each kind of text counts towards a profile, measured in comments. To be tuned with real data. */
export const WEIGHT_COMMENT = 1;
/** A Loom video the person recorded: natural, unrehearsed speech, so it counts as much as a comment. */
export const WEIGHT_LOOM_TRANSCRIPT = WEIGHT_COMMENT;
/** A page its creator is the only one to have edited. */
export const WEIGHT_PAGE_SOLE_EDITOR = 0.5;
/** A page other people edited too: their words are mixed in. */
export const WEIGHT_PAGE_SHARED = 0.25;

/**
 * Weight of a page for its author, from the people who edited it. Only a page whose editors are known and are
 * the author alone gets the higher weight: unknown or empty editors are not proof that nobody else edited it.
 */
export function pageWeight(authorId: string, editorIds: readonly string[] | undefined): number {
  if (!editorIds || editorIds.length === 0) return WEIGHT_PAGE_SHARED;
  return editorIds.every((id) => id === authorId) ? WEIGHT_PAGE_SOLE_EDITOR : WEIGHT_PAGE_SHARED;
}

export interface TextPage {
  readonly items: readonly TextItem[];
  /** Opaque to the service. Absent when the source has nothing more to give for this person. */
  readonly nextCursor?: string;
}

export interface ReadRequest {
  readonly subjectId: string;
  /** Only texts newer than this, when the source can filter. */
  readonly since?: Date;
  readonly cursor?: string;
}

/** Who the run acts as: sources that need a user (the Teamwork Graph) read with this person's permissions. */
export interface RunContext {
  readonly actingAs: string;
}

/** Where a run stopped for one person and source, so the next run resumes instead of starting over. */
export interface SourceCursor {
  readonly subjectId: string;
  readonly sourceId: string;
  /** Present while a walk is in progress. */
  readonly cursor?: string;
  /** When the last complete walk started: the next walk only asks for newer texts. */
  readonly since?: Date;
}

export type RunStatus =
  | 'completed'
  | 'budget-exhausted'
  | 'aborted'
  | 'disabled'
  | 'no-identity'
  | 'already-running';

export interface RunSummary {
  readonly startedAt: Date;
  readonly finishedAt: Date;
  readonly status: RunStatus;
  readonly subjects: number;
  /** Texts analysed, one each. */
  readonly texts: number;
  /** Texts counted once weighted. */
  readonly textsRead: number;
  readonly failures: number;
}

export interface AnalysisOptions {
  /** Time a run may spend before it saves its place and asks to be continued. Below the 15 minute function limit. */
  readonly budgetMs: number;
  /** How long a run keeps the lock. A little above the function limit, so a crashed run frees it by itself. */
  readonly leaseTtlMs: number;
  /** Texts of one person sent to the analyzer in one call. */
  readonly batchSize: number;
  /** Longer texts are cut, to bound cost and time. */
  readonly maxTextChars: number;
  /** Minimum time between two analyzer calls (Forge LLM allows 100 per minute per installation). */
  readonly minCallIntervalMs: number;
  /** Analyzer failures in a row that stop the run. */
  readonly maxConsecutiveFailures: number;
}

export const DEFAULT_ANALYSIS_OPTIONS: AnalysisOptions = {
  budgetMs: 12 * 60_000,
  leaseTtlMs: 16 * 60_000,
  batchSize: 10,
  maxTextChars: 1_500,
  minCallIntervalMs: 650,
  maxConsecutiveFailures: 3,
};

/**
 * The analyzer will never accept this input (for example a content policy of the model provider). Unlike an
 * outage, trying again changes nothing, so the service skips the text for good instead of retrying it.
 */
export class AnalysisRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalysisRejectedError';
  }
}

/**
 * The source turned away the identity it was asked to read as (the person is not allowed to query the
 * organization, never consented, or is not an Atlassian user at all). The service then tries the fallback
 * identity instead of counting a failure.
 */
export class IdentityRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IdentityRefusedError';
  }
}

import type { AiObservation } from '../../../profile/services/domain/blend';
import type { ReadRequest, RunContext, RunSummary, SourceCursor, TextPage } from '../domain/analysis';

/** Outbound port: a place where people write (Jira comments, Confluence comments, Slack...). One adapter per source. */
export interface TextSourcePort {
  /** Matches an id of the source catalog in the settings entity. */
  readonly id: string;
  /** One page of one person's texts. Pages are small so the caller can stop between them. */
  readPage(context: RunContext, request: ReadRequest): Promise<TextPage>;
}

/** Outbound port: estimates all twelve traits from a batch of one person's texts. Never keeps the texts. */
export interface TraitAnalyzerPort {
  analyze(texts: readonly string[]): Promise<AiObservation>;
}

/** Outbound port: bookkeeping that makes runs resumable and idempotent. It never holds text. */
export interface AnalysisStateRepository {
  getCursor(subjectId: string, sourceId: string): Promise<SourceCursor | undefined>;
  saveCursor(cursor: SourceCursor): Promise<void>;
  /**
   * Of these text ids, the ones not analysed before. With `reclaimFor`, texts processed before processed texts
   * were tied to a person (no owner recorded) count as not analysed: the caller vouches that nothing of this
   * person was counted from them.
   */
  filterUnprocessed(sourceId: string, textIds: readonly string[], reclaimFor?: string): Promise<string[]>;
  /** Remembers only source and text identifiers and the date, so a text is never counted twice. Gives an owner to texts that had none. */
  markProcessed(sourceId: string, textIds: readonly string[], at: Date, subjectId: string): Promise<void>;
  /** Forgets one person's cursors and processed texts, so the next run reads their texts again. */
  forgetSubject(subjectId: string): Promise<void>;
  recordRun(summary: RunSummary): Promise<void>;
  lastRun(): Promise<RunSummary | undefined>;
}

/** Outbound port: one run at a time. A lock that expires on its own, so a crashed run does not block the next. */
export interface RunLeasePort {
  acquire(owner: string, ttlMs: number): Promise<boolean>;
  release(owner: string): Promise<void>;
}

/** Outbound port: whose profiles can be built. Usable from a job, where no user is signed in. */
export interface SubjectDirectoryPort {
  listSubjectIds(): Promise<string[]>;
}

/** Outbound port: asks for an analysis run to happen soon, in its own function with the full 15 minutes. */
export interface AnalysisQueuePort {
  enqueue(): Promise<void>;
}

/** Outbound port: which Jira projects are service projects (Jira Service Management), by project key. */
export interface ServiceProjectsPort {
  listServiceProjectKeys(): Promise<ReadonlySet<string>>;
}

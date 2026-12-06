/** Types shared by the backend and the Custom UI for the automated analysis. */

export type AnalysisRunStatus =
  | 'completed'
  | 'budget-exhausted'
  | 'aborted'
  | 'disabled'
  | 'no-identity'
  | 'already-running';

export interface AnalysisRunDto {
  readonly status: AnalysisRunStatus;
  /** ISO-8601. */
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly subjects: number;
  /** Texts analysed, one each. */
  readonly texts: number;
  /** Texts counted once weighted. */
  readonly textsRead: number;
  readonly failures: number;
}

export interface AnalysisStatusDto {
  /** `null` until the first run finishes. */
  readonly lastRun: AnalysisRunDto | null;
}

export interface RunAnalysisResponse {
  readonly queued: true;
}

import { DEFAULT_ENABLED_SOURCES } from './source';

/** Site-wide Bridge settings. They apply to everyone and only Bridge admins can change them. */
export interface AppSettings {
  readonly aiTuningEnabled: boolean;
  /** Ids of the text sources the analysis may read. */
  readonly enabledSources: readonly string[];
  /** The admin who last changed AI analysis: the analysis falls back to reading as them. */
  readonly updatedBy?: string;
  readonly updatedAt?: Date;
}

/** Until an admin decides otherwise, the AI may refine profiles, reading Jira comments only. */
export const DEFAULT_SETTINGS: AppSettings = { aiTuningEnabled: true, enabledSources: DEFAULT_ENABLED_SOURCES };

/** Contracts between the Custom UI and the settings resolvers. Dates travel as ISO strings. */

export type SourceStatus = 'CONNECTED' | 'NOT_CONNECTED';

export interface SourceDto {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly status: SourceStatus;
}

export interface SettingsDto {
  /** When on, the AI refines profiles from written text. Applies to everyone. */
  readonly aiTuningEnabled: boolean;
  /** Who last changed the settings, if anyone has. */
  readonly updatedBy?: string;
  readonly updatedAt?: string;
  readonly sources: SourceDto[];
}

export interface SetAiTuningRequest {
  readonly enabled: boolean;
}

export interface SetSourceEnabledRequest {
  readonly sourceId: string;
  readonly enabled: boolean;
}

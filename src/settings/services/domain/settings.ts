/** Site-wide Bridge settings. They apply to everyone and only Bridge admins can change them. */
export interface AppSettings {
  readonly aiTuningEnabled: boolean;
  readonly updatedBy?: string;
  readonly updatedAt?: Date;
}

/** Until an admin decides otherwise, the AI may refine profiles. */
export const DEFAULT_SETTINGS: AppSettings = { aiTuningEnabled: true };

import type { AppSettings } from '../domain/settings';

/** Outbound port: where the site-wide settings are kept. */
export interface SettingsRepository {
  /** `undefined` until someone changes a setting for the first time. */
  get(): Promise<AppSettings | undefined>;
  save(settings: AppSettings): Promise<void>;
}

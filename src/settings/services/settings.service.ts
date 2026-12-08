import { ValidationError } from '../../shared/domain/errors';
import { type AppSettings, DEFAULT_SETTINGS } from './domain/settings';
import { SOURCE_CATALOG, type SourceInfo, isKnownSource } from './domain/source';
import type { SettingsRepository } from './ports/settings.repository';

export interface SettingsView extends AppSettings {
  readonly sources: SourceInfo[];
}

/** Use cases of the settings screen. Who may call them is decided by the controller's guards. */
export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly now: () => Date,
  ) {}

  async getSettings(): Promise<SettingsView> {
    const settings = await this.current();
    return { ...settings, sources: this.listSources(settings) };
  }

  async setAiTuning(enabled: boolean, actorAccountId: string): Promise<SettingsView> {
    const settings = await this.current();
    await this.repository.save({ ...settings, aiTuningEnabled: enabled, updatedBy: actorAccountId, updatedAt: this.now() });
    return this.getSettings();
  }

  /**
   * Connects or disconnects a text source. It does not touch who last changed AI analysis, because the analysis
   * falls back to reading as that admin.
   */
  async setSourceEnabled(sourceId: string, enabled: boolean): Promise<SettingsView> {
    if (!isKnownSource(sourceId)) throw new ValidationError(`Unknown source: ${sourceId}`);
    const settings = await this.current();
    const others = settings.enabledSources.filter((id) => id !== sourceId);
    const enabledSources = SOURCE_CATALOG.map((source) => source.id).filter((id) =>
      id === sourceId ? enabled : others.includes(id),
    );
    await this.repository.save({ ...settings, enabledSources });
    return this.getSettings();
  }

  private async current(): Promise<AppSettings> {
    return (await this.repository.get()) ?? DEFAULT_SETTINGS;
  }

  private listSources(settings: AppSettings): SourceInfo[] {
    return SOURCE_CATALOG.map((source) => ({
      ...source,
      status: settings.enabledSources.includes(source.id) ? 'CONNECTED' : 'NOT_CONNECTED',
    }));
  }
}

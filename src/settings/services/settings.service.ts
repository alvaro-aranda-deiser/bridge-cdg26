import { type AppSettings, DEFAULT_SETTINGS } from './domain/settings';
import { SOURCE_CATALOG, type SourceInfo } from './domain/source';
import type { SettingsRepository } from './ports/settings.repository';
import type { SourceAvailabilityPort } from './ports/source-availability.port';

export interface SettingsView extends AppSettings {
  readonly sources: SourceInfo[];
}

/** Use cases of the settings screen. Who may call them is decided by the controller's guards. */
export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly sources: SourceAvailabilityPort,
    private readonly now: () => Date,
  ) {}

  async getSettings(): Promise<SettingsView> {
    const settings = (await this.repository.get()) ?? DEFAULT_SETTINGS;
    return { ...settings, sources: await this.listSources() };
  }

  async setAiTuning(enabled: boolean, actorAccountId: string): Promise<SettingsView> {
    await this.repository.save({ aiTuningEnabled: enabled, updatedBy: actorAccountId, updatedAt: this.now() });
    return this.getSettings();
  }

  private listSources(): Promise<SourceInfo[]> {
    return Promise.all(
      SOURCE_CATALOG.map(async (source) => ({
        ...source,
        status: (await this.sources.isConnected(source.id)) ? ('CONNECTED' as const) : ('NOT_CONNECTED' as const),
      })),
    );
  }
}

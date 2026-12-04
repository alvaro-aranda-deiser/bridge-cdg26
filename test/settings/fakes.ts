import type { AppSettings } from '../../src/settings/services/domain/settings';
import type { SettingsRepository } from '../../src/settings/services/ports/settings.repository';
import type { SourceAvailabilityPort } from '../../src/settings/services/ports/source-availability.port';

export class InMemorySettingsRepository implements SettingsRepository {
  stored: AppSettings | undefined;

  async get(): Promise<AppSettings | undefined> {
    return this.stored;
  }

  async save(settings: AppSettings): Promise<void> {
    this.stored = settings;
  }
}

export class FakeSourceAvailability implements SourceAvailabilityPort {
  constructor(private readonly connected: readonly string[] = []) {}

  async isConnected(sourceId: string): Promise<boolean> {
    return this.connected.includes(sourceId);
  }
}

import type { AppSettings } from '../../src/settings/services/domain/settings';
import type { SettingsRepository } from '../../src/settings/services/ports/settings.repository';

export class InMemorySettingsRepository implements SettingsRepository {
  stored: AppSettings | undefined;

  async get(): Promise<AppSettings | undefined> {
    return this.stored;
  }

  async save(settings: AppSettings): Promise<void> {
    this.stored = settings;
  }
}

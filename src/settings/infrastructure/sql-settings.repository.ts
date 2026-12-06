import sql from '@forge/sql';
import { DEFAULT_ENABLED_SOURCES } from '../services/domain/source';
import type { AppSettings } from '../services/domain/settings';
import type { SettingsRepository } from '../services/ports/settings.repository';

interface SettingsRow {
  ai_tuning_enabled: number;
  enabled_sources: string | null;
  updated_by: string | null;
  updated_at: string | Date | null;
}

/** Adapter: the single settings row in Forge SQL. */
export class SqlSettingsRepository implements SettingsRepository {
  async get(): Promise<AppSettings | undefined> {
    const result = await sql
      .prepare<SettingsRow>('SELECT ai_tuning_enabled, enabled_sources, updated_by, updated_at FROM settings WHERE id = 1')
      .execute();
    const row = result.rows[0];
    if (!row) return undefined;
    return {
      aiTuningEnabled: Boolean(row.ai_tuning_enabled),
      enabledSources: row.enabled_sources === null ? DEFAULT_ENABLED_SOURCES : parseSources(row.enabled_sources),
      ...(row.updated_by ? { updatedBy: row.updated_by } : {}),
      ...(row.updated_at ? { updatedAt: new Date(row.updated_at) } : {}),
    };
  }

  async save(settings: AppSettings): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO settings (id, ai_tuning_enabled, enabled_sources, updated_by, updated_at) VALUES (1, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE ai_tuning_enabled = VALUES(ai_tuning_enabled),
           enabled_sources = VALUES(enabled_sources),
           updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
      )
      .bindParams(
        settings.aiTuningEnabled ? 1 : 0,
        settings.enabledSources.join(','),
        settings.updatedBy ?? null,
        settings.updatedAt ?? null,
      )
      .execute();
  }
}

/** An empty string is a real choice: no source connected. */
function parseSources(stored: string): string[] {
  return stored === '' ? [] : stored.split(',');
}

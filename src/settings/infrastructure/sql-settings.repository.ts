import sql from '@forge/sql';
import type { AppSettings } from '../services/domain/settings';
import type { SettingsRepository } from '../services/ports/settings.repository';

interface SettingsRow {
  ai_tuning_enabled: number;
  updated_by: string | null;
  updated_at: string | Date | null;
}

/** Adapter: the single settings row in Forge SQL. */
export class SqlSettingsRepository implements SettingsRepository {
  async get(): Promise<AppSettings | undefined> {
    const result = await sql
      .prepare<SettingsRow>('SELECT ai_tuning_enabled, updated_by, updated_at FROM settings WHERE id = 1')
      .execute();
    const row = result.rows[0];
    if (!row) return undefined;
    return {
      aiTuningEnabled: Boolean(row.ai_tuning_enabled),
      ...(row.updated_by ? { updatedBy: row.updated_by } : {}),
      ...(row.updated_at ? { updatedAt: new Date(row.updated_at) } : {}),
    };
  }

  async save(settings: AppSettings): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO settings (id, ai_tuning_enabled, updated_by, updated_at) VALUES (1, ?, ?, ?)
         ON DUPLICATE KEY UPDATE ai_tuning_enabled = VALUES(ai_tuning_enabled),
           updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
      )
      .bindParams(settings.aiTuningEnabled ? 1 : 0, settings.updatedBy ?? null, settings.updatedAt ?? null)
      .execute();
  }
}

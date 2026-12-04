import type { Migration } from '../../shared/infrastructure/migration';

/** Forge SQL schema of the `settings` entity. Same rules as the profile schema: idempotent, backwards compatible. */
export const SETTINGS_MIGRATIONS: readonly Migration[] = [
  {
    name: 'v003_settings_create_settings',
    // A single row (id = 1): the settings are site-wide.
    sql: `CREATE TABLE IF NOT EXISTS settings (
      id TINYINT NOT NULL PRIMARY KEY,
      ai_tuning_enabled TINYINT(1) NOT NULL,
      updated_by VARCHAR(128) NULL,
      updated_at DATETIME(3) NULL
    )`,
  },
];

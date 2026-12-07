import type { Migration } from '../../shared/infrastructure/migration';

/** Forge SQL schema of the `access` entity. Same rules as the other schemas: idempotent, backwards compatible. */
export const ACCESS_MIGRATIONS: readonly Migration[] = [
  {
    name: 'v018_access_create_access_policy',
    // A single row (id = 1): the policy is site-wide. Groups are JSON lists of { id, name }.
    sql: `CREATE TABLE IF NOT EXISTS access_policy (
      id TINYINT NOT NULL PRIMARY KEY,
      admin_groups TEXT NOT NULL,
      user_groups TEXT NOT NULL,
      updated_by VARCHAR(128) NULL,
      updated_at DATETIME(3) NULL
    )`,
  },
];

import type { Migration } from '../../shared/infrastructure/migration';

/** Forge SQL schema of the `progress` entity: counters about consultations, never the text of a message. */
export const PROGRESS_MIGRATIONS: readonly Migration[] = [
  {
    name: 'v004_progress_create_consultation',
    sql: `CREATE TABLE IF NOT EXISTS consultation (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      author_account_id VARCHAR(128) NOT NULL,
      receiver_account_id VARCHAR(128) NULL,
      receiver_color CHAR(1) NULL,
      suggestion_count INT NOT NULL,
      created_at DATETIME(3) NOT NULL,
      INDEX idx_consultation_author (author_account_id, created_at)
    )`,
  },
  {
    name: 'v005_progress_create_consultation_suggestion',
    sql: `CREATE TABLE IF NOT EXISTS consultation_suggestion (
      consultation_id VARCHAR(36) NOT NULL,
      suggestion_type VARCHAR(16) NOT NULL,
      PRIMARY KEY (consultation_id, suggestion_type)
    )`,
  },
];

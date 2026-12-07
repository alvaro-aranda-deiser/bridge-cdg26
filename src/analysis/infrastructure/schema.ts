/**
 * Forge SQL schema of the `analysis` entity: bookkeeping for automated runs. It never holds any text that
 * was analysed, only identifiers, dates and counters.
 */
import type { Migration } from '../../shared/infrastructure/migration';

export const ANALYSIS_MIGRATIONS: readonly Migration[] = [
  {
    name: 'v006_analysis_create_analysis_cursor',
    sql: `CREATE TABLE IF NOT EXISTS analysis_cursor (
      subject_id VARCHAR(128) NOT NULL,
      source_id VARCHAR(64) NOT NULL,
      cursor_value TEXT NULL,
      since DATETIME(3) NULL,
      PRIMARY KEY (subject_id, source_id)
    )`,
  },
  {
    name: 'v007_analysis_create_processed_text',
    sql: `CREATE TABLE IF NOT EXISTS processed_text (
      source_id VARCHAR(64) NOT NULL,
      text_id VARCHAR(190) NOT NULL,
      processed_at DATETIME(3) NOT NULL,
      PRIMARY KEY (source_id, text_id)
    )`,
  },
  {
    name: 'v008_analysis_create_analysis_lease',
    sql: `CREATE TABLE IF NOT EXISTS analysis_lease (
      id TINYINT NOT NULL PRIMARY KEY,
      owner VARCHAR(64) NOT NULL,
      expires_at DATETIME(3) NOT NULL
    )`,
  },
  {
    name: 'v009_analysis_create_analysis_run',
    sql: `CREATE TABLE IF NOT EXISTS analysis_run (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      started_at DATETIME(3) NOT NULL,
      finished_at DATETIME(3) NOT NULL,
      status VARCHAR(24) NOT NULL,
      subjects INT NOT NULL,
      texts_read INT NOT NULL,
      failures INT NOT NULL,
      INDEX idx_analysis_run_started (started_at)
    )`,
  },
  {
    name: 'v013_analysis_run_add_texts_weight',
    // Texts are weighted (a page counts less than a comment), so the run total can be fractional.
    sql: 'ALTER TABLE analysis_run ADD COLUMN texts_weight DECIMAL(10,2) NOT NULL DEFAULT 0',
  },
  {
    name: 'v016_analysis_processed_text_add_subject',
    // Whose text it was, so one person can be forgotten and read again. Rows from before stay unattributed.
    sql: 'ALTER TABLE processed_text ADD COLUMN IF NOT EXISTS subject_id VARCHAR(128) NULL',
  },
  {
    name: 'v017_analysis_processed_text_index_subject',
    sql: 'CREATE INDEX IF NOT EXISTS idx_processed_text_subject ON processed_text (subject_id)',
  },
];

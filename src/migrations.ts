import { Queue } from '@forge/events';
import { migrationRunner } from '@forge/sql';
import { ACCESS_MIGRATIONS } from './access/infrastructure/schema';
import { ANALYSIS_MIGRATIONS } from './analysis/infrastructure/schema';
import { PROFILE_MIGRATIONS } from './profile/infrastructure/schema';
import { PROGRESS_MIGRATIONS } from './progress/infrastructure/schema';
import { SETTINGS_MIGRATIONS } from './settings/infrastructure/schema';

/**
 * Composition root for the database schema: gathers every entity's migrations in order and runs them.
 * Forge SQL allows a single `migrationRunner` per app and tracks which migrations ran per installation.
 */
const ALL_MIGRATIONS = [...PROFILE_MIGRATIONS, ...SETTINGS_MIGRATIONS, ...PROGRESS_MIGRATIONS, ...ANALYSIS_MIGRATIONS, ...ACCESS_MIGRATIONS];

const RETRY_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 2_000;

const queue = new Queue({ key: 'schema-migration-queue' });

/** Trigger target (installed/upgraded, and hourly as a safety net for minor releases). */
export async function enqueueMigration(): Promise<void> {
  await queue.push({ body: { reason: 'schema-migration' } });
}

/** Queue consumer (app event schema 2: bound with `function:` in manifest.yml, up to 15 minutes). */
export async function runMigration(): Promise<void> {
  let runner = migrationRunner;
  for (const migration of ALL_MIGRATIONS) {
    runner = runner.enqueue(migration.name, migration.sql);
  }

  const deadline = Date.now() + RETRY_TIMEOUT_MS;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const applied = await runner.run();
      console.log('Migrations applied:', applied);
      return;
    } catch (error) {
      lastError = error;
      console.warn('Migration attempt failed, retrying:', error);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
  // Let the async events API retry the event within its retention window.
  throw lastError;
}

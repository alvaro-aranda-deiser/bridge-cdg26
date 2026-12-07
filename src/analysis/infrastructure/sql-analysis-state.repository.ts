import { randomUUID } from 'node:crypto';
import sql from '@forge/sql';
import type { RunStatus, RunSummary, SourceCursor } from '../services/domain/analysis';
import type { AnalysisStateRepository, RunLeasePort } from '../services/ports/analysis.ports';

const CHUNK = 100;
const KEEP_RUNS_DAYS = 30;
const DAY_MS = 86_400_000;

interface CursorRow {
  subject_id: string;
  source_id: string;
  cursor_value: string | null;
  since: string | Date | null;
}

interface TextIdRow {
  text_id: string;
}

interface RunRow {
  started_at: string | Date;
  finished_at: string | Date;
  status: string;
  subjects: number;
  texts_read: number;
  texts_weight: number | string;
  failures: number;
}

function chunks<T>(items: readonly T[]): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += CHUNK) result.push(items.slice(start, start + CHUNK));
  return result;
}

/** Adapter: cursors, processed text identifiers and run summaries in Forge SQL. Never any text. */
export class SqlAnalysisStateRepository implements AnalysisStateRepository {
  async getCursor(subjectId: string, sourceId: string): Promise<SourceCursor | undefined> {
    const result = await sql
      .prepare<CursorRow>(
        'SELECT subject_id, source_id, cursor_value, since FROM analysis_cursor WHERE subject_id = ? AND source_id = ?',
      )
      .bindParams(subjectId, sourceId)
      .execute();
    const row = result.rows[0];
    if (!row) return undefined;
    return {
      subjectId: row.subject_id,
      sourceId: row.source_id,
      ...(row.cursor_value ? { cursor: row.cursor_value } : {}),
      ...(row.since ? { since: new Date(row.since) } : {}),
    };
  }

  async saveCursor(cursor: SourceCursor): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO analysis_cursor (subject_id, source_id, cursor_value, since) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE cursor_value = VALUES(cursor_value), since = VALUES(since)`,
      )
      .bindParams(cursor.subjectId, cursor.sourceId, cursor.cursor ?? null, cursor.since ?? null)
      .execute();
  }

  async filterUnprocessed(sourceId: string, textIds: readonly string[], reclaimFor?: string): Promise<string[]> {
    const seen = new Set<string>();
    for (const ids of chunks(textIds)) {
      const placeholders = ids.map(() => '?').join(', ');
      const result = await sql
        .prepare<TextIdRow>(
          `SELECT text_id FROM processed_text WHERE source_id = ? AND text_id IN (${placeholders})${
            reclaimFor ? ' AND subject_id IS NOT NULL' : ''
          }`,
        )
        .bindParams(sourceId, ...ids)
        .execute();
      for (const row of result.rows) seen.add(row.text_id);
    }
    return textIds.filter((id) => !seen.has(id));
  }

  async markProcessed(sourceId: string, textIds: readonly string[], at: Date, subjectId: string): Promise<void> {
    for (const ids of chunks(textIds)) {
      const values = ids.map(() => '(?, ?, ?, ?)').join(', ');
      const params = ids.flatMap((id) => [sourceId, id, at, subjectId]);
      await sql
        .prepare(
          `INSERT INTO processed_text (source_id, text_id, processed_at, subject_id) VALUES ${values}
           ON DUPLICATE KEY UPDATE subject_id = COALESCE(subject_id, VALUES(subject_id))`,
        )
        .bindParams(...params)
        .execute();
    }
  }

  async forgetSubject(subjectId: string): Promise<void> {
    await sql.prepare('DELETE FROM analysis_cursor WHERE subject_id = ?').bindParams(subjectId).execute();
    await sql.prepare('DELETE FROM processed_text WHERE subject_id = ?').bindParams(subjectId).execute();
  }

  async recordRun(summary: RunSummary): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO analysis_run (id, started_at, finished_at, status, subjects, texts_read, failures, texts_weight)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bindParams(
        randomUUID(),
        summary.startedAt,
        summary.finishedAt,
        summary.status,
        summary.subjects,
        summary.texts,
        summary.failures,
        summary.textsRead,
      )
      .execute();
    // Old summaries are of no use: keep a month.
    await sql
      .prepare('DELETE FROM analysis_run WHERE started_at < ?')
      .bindParams(new Date(summary.finishedAt.getTime() - KEEP_RUNS_DAYS * DAY_MS))
      .execute();
  }

  async lastRun(): Promise<RunSummary | undefined> {
    const result = await sql
      .prepare<RunRow>(
        `SELECT started_at, finished_at, status, subjects, texts_read, failures, texts_weight
         FROM analysis_run ORDER BY started_at DESC LIMIT 1`,
      )
      .execute();
    const row = result.rows[0];
    if (!row) return undefined;
    return {
      startedAt: new Date(row.started_at),
      finishedAt: new Date(row.finished_at),
      status: row.status as RunStatus,
      subjects: row.subjects,
      texts: row.texts_read,
      textsRead: Number(row.texts_weight),
      failures: row.failures,
    };
  }
}

interface OwnerRow {
  owner: string;
}

/** Adapter: a single-row lock in Forge SQL. The lease expires on its own, so a crashed run cannot block forever. */
export class SqlRunLease implements RunLeasePort {
  constructor(private readonly now: () => Date = () => new Date()) {}

  async acquire(owner: string, ttlMs: number): Promise<boolean> {
    const now = this.now();
    const expiresAt = new Date(now.getTime() + ttlMs);
    // Takes the lock if nobody ever had it, or if the holder's lease has run out (or it is already ours).
    await sql
      .prepare('INSERT IGNORE INTO analysis_lease (id, owner, expires_at) VALUES (1, ?, ?)')
      .bindParams(owner, expiresAt)
      .execute();
    await sql
      .prepare('UPDATE analysis_lease SET owner = ?, expires_at = ? WHERE id = 1 AND (expires_at < ? OR owner = ?)')
      .bindParams(owner, expiresAt, now, owner)
      .execute();
    const result = await sql.prepare<OwnerRow>('SELECT owner FROM analysis_lease WHERE id = 1').execute();
    return result.rows[0]?.owner === owner;
  }

  async release(owner: string): Promise<void> {
    await sql.prepare('DELETE FROM analysis_lease WHERE id = 1 AND owner = ?').bindParams(owner).execute();
  }
}

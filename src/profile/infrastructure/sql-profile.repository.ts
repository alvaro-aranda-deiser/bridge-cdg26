import { randomUUID } from 'node:crypto';
import sql from '@forge/sql';
import type { Profile, ProfileChange, SourceTexts, SubjectKind } from '../services/domain/profile';
import type { ProfileRepository } from '../services/ports/profile.repository';
import {
  type ProfileChangeRow,
  type ProfileRow,
  changeToParams,
  profileToParams,
  rowToChange,
  rowToProfile,
  storageKey,
  subjectIdOf,
} from './profile-row-mapper';

/** Keeps each IN (...) list, and so each request, small. */
const FIND_MANY_CHUNK = 200;
const HISTORY_LIMIT = 100;

const PROFILE_COLUMNS = 'subject_id, kind, traits, manually_adjusted, texts_read, updated_at, texts_weight, ai_traits';
const CHANGE_COLUMNS =
  'id, subject_id, trait, from_value, to_value, author_type, author_account_id, reason, changed_at';

/** Adapter: profiles and their history in Forge SQL, for one kind of subject (Jira users or JSM customers). */
export class SqlProfileRepository implements ProfileRepository {
  constructor(private readonly kind: SubjectKind = 'user') {}

  async find(subjectId: string): Promise<Profile | undefined> {
    const result = await sql
      .prepare<ProfileRow>(`SELECT ${PROFILE_COLUMNS} FROM profile WHERE subject_id = ?`)
      .bindParams(storageKey(this.kind, subjectId))
      .execute();
    const row = result.rows[0];
    return row ? rowToProfile(row) : undefined;
  }

  async findMany(subjectIds: readonly string[]): Promise<Profile[]> {
    const profiles: Profile[] = [];
    for (let start = 0; start < subjectIds.length; start += FIND_MANY_CHUNK) {
      const chunk = subjectIds.slice(start, start + FIND_MANY_CHUNK).map((id) => storageKey(this.kind, id));
      const placeholders = chunk.map(() => '?').join(', ');
      const result = await sql
        .prepare<ProfileRow>(`SELECT ${PROFILE_COLUMNS} FROM profile WHERE subject_id IN (${placeholders})`)
        .bindParams(...chunk)
        .execute();
      profiles.push(...result.rows.map(rowToProfile));
    }
    return profiles;
  }

  /** One statement, so the profile is saved atomically. */
  async save(profile: Profile): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO profile (${PROFILE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE kind = VALUES(kind), traits = VALUES(traits),
           manually_adjusted = VALUES(manually_adjusted), texts_read = VALUES(texts_read),
           updated_at = VALUES(updated_at), texts_weight = VALUES(texts_weight),
           ai_traits = VALUES(ai_traits)`,
      )
      .bindParams(...profileToParams(profile))
      .execute();
  }

  async appendChange(change: ProfileChange): Promise<void> {
    await sql
      .prepare(`INSERT INTO profile_change (${CHANGE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bindParams(...changeToParams(randomUUID(), change, this.kind))
      .execute();
  }

  async listChanges(subjectId: string): Promise<ProfileChange[]> {
    const result = await sql
      .prepare<ProfileChangeRow>(
        `SELECT ${CHANGE_COLUMNS} FROM profile_change WHERE subject_id = ?
         ORDER BY changed_at DESC LIMIT ${HISTORY_LIMIT}`,
      )
      .bindParams(storageKey(this.kind, subjectId))
      .execute();
    return result.rows.map(rowToChange);
  }

  async remove(subjectId: string): Promise<void> {
    const key = storageKey(this.kind, subjectId);
    await sql.prepare('DELETE FROM profile_source_text WHERE subject_id = ?').bindParams(key).execute();
    await sql.prepare('DELETE FROM profile WHERE subject_id = ?').bindParams(key).execute();
  }

  async addSourceTexts(subjectId: string, sourceId: string, texts: number, weight: number): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO profile_source_text (subject_id, source_id, texts, weight) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE texts = texts + VALUES(texts), weight = weight + VALUES(weight)`,
      )
      .bindParams(storageKey(this.kind, subjectId), sourceId, texts, weight)
      .execute();
  }

  async listSourceTexts(subjectIds: readonly string[]): Promise<Map<string, SourceTexts[]>> {
    const bySubject = new Map<string, SourceTexts[]>();
    for (let start = 0; start < subjectIds.length; start += FIND_MANY_CHUNK) {
      const chunk = subjectIds.slice(start, start + FIND_MANY_CHUNK).map((id) => storageKey(this.kind, id));
      const placeholders = chunk.map(() => '?').join(', ');
      const result = await sql
        .prepare<SourceTextsRow>(
          `SELECT subject_id, source_id, texts, weight FROM profile_source_text
           WHERE subject_id IN (${placeholders}) ORDER BY source_id`,
        )
        .bindParams(...chunk)
        .execute();
      for (const row of result.rows) {
        const subjectId = subjectIdOf(row.subject_id);
        const list = bySubject.get(subjectId) ?? [];
        list.push({ sourceId: row.source_id, texts: Number(row.texts), weight: Number(row.weight) });
        bySubject.set(subjectId, list);
      }
    }
    return bySubject;
  }
}

interface SourceTextsRow {
  subject_id: string;
  source_id: string;
  texts: number;
  weight: string | number;
}

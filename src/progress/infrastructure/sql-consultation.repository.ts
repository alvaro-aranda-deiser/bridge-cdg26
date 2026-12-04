import { randomUUID } from 'node:crypto';
import sql from '@forge/sql';
import { SUGGESTION_TYPES, type SuggestionType } from '../../coaching/services/domain/suggestion-type';
import { COLORS, type DiscColor } from '../../profile/services/domain/disc';
import type { Consultation, NewConsultation } from '../services/domain/consultation';
import type { ConsultationRepository } from '../services/ports/consultation.repository';

interface ConsultationRow {
  id: string;
  author_account_id: string;
  receiver_account_id: string | null;
  receiver_color: string | null;
  created_at: string | Date;
}

interface SuggestionRow {
  consultation_id: string;
  suggestion_type: string;
}

const CHUNK = 200;

function isColor(value: string | null): value is DiscColor {
  return value !== null && (COLORS as readonly string[]).includes(value);
}

function isType(value: string): value is SuggestionType {
  return (SUGGESTION_TYPES as readonly string[]).includes(value);
}

/** Adapter: consultation counters in Forge SQL. */
export class SqlConsultationRepository implements ConsultationRepository {
  async add(consultation: NewConsultation): Promise<void> {
    const id = randomUUID();
    await sql
      .prepare(
        `INSERT INTO consultation (id, author_account_id, receiver_account_id, receiver_color, suggestion_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bindParams(
        id,
        consultation.authorAccountId,
        consultation.receiverAccountId ?? null,
        consultation.receiverColor ?? null,
        consultation.suggestions.length,
        consultation.createdAt,
      )
      .execute();
    for (const type of consultation.suggestions) {
      await sql
        .prepare('INSERT INTO consultation_suggestion (consultation_id, suggestion_type) VALUES (?, ?)')
        .bindParams(id, type)
        .execute();
    }
  }

  async listByAuthor(authorAccountId: string, limit: number): Promise<Consultation[]> {
    // Forge SQL rejects a bound LIMIT, so the (validated) integer is inlined.
    const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 10_000));
    const rows = (
      await sql
        .prepare<ConsultationRow>(
          `SELECT id, author_account_id, receiver_account_id, receiver_color, created_at
           FROM consultation WHERE author_account_id = ? ORDER BY created_at DESC LIMIT ${safeLimit}`,
        )
        .bindParams(authorAccountId)
        .execute()
    ).rows;

    const byConsultation = new Map<string, SuggestionType[]>();
    for (let start = 0; start < rows.length; start += CHUNK) {
      const ids = rows.slice(start, start + CHUNK).map((row) => row.id);
      const placeholders = ids.map(() => '?').join(', ');
      const suggestions = (
        await sql
          .prepare<SuggestionRow>(
            `SELECT consultation_id, suggestion_type FROM consultation_suggestion WHERE consultation_id IN (${placeholders})`,
          )
          .bindParams(...ids)
          .execute()
      ).rows;
      for (const row of suggestions) {
        if (!isType(row.suggestion_type)) continue;
        byConsultation.set(row.consultation_id, [...(byConsultation.get(row.consultation_id) ?? []), row.suggestion_type]);
      }
    }

    return rows.map((row) => ({
      id: row.id,
      authorAccountId: row.author_account_id,
      ...(row.receiver_account_id ? { receiverAccountId: row.receiver_account_id } : {}),
      ...(isColor(row.receiver_color) ? { receiverColor: row.receiver_color } : {}),
      suggestions: byConsultation.get(row.id) ?? [],
      createdAt: new Date(row.created_at),
    }));
  }
}

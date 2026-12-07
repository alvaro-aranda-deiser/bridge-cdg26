import { ALL_TRAITS, type TraitKey, type TraitScores, emptyTraits, isTraitKey } from '../services/domain/disc';
import type { ChangeAuthor, Profile, ProfileChange, SubjectKind } from '../services/domain/profile';

/** Pure mapping between SQL rows and domain objects. Forge SQL returns dates as strings and booleans as 0/1. */

export interface ProfileRow {
  subject_id: string;
  kind: string;
  traits: string;
  manually_adjusted: number;
  texts_read: number;
  updated_at: string;
  /** Weighted count of texts. DECIMAL: the driver may return it as a string. */
  texts_weight: number | string;
  /** JSON of the automatic traits kept aside while the profile is manual; `null` otherwise. */
  ai_traits: string | null;
}

export interface ProfileChangeRow {
  id: string;
  subject_id: string;
  trait: string;
  from_value: number;
  to_value: number;
  author_type: string;
  author_account_id: string | null;
  reason: string | null;
  changed_at: string;
}

/**
 * Profiles are stored by `subject_id` alone, but one account can be a Jira user and a JSM customer at once and the
 * two must not share a profile. Customers get a prefix; users keep the bare account id, so existing rows stay valid.
 */
const CUSTOMER_PREFIX = 'customer:';

export function storageKey(kind: SubjectKind, subjectId: string): string {
  return kind === 'customer' ? `${CUSTOMER_PREFIX}${subjectId}` : subjectId;
}

export function subjectIdOf(storedKey: string): string {
  return storedKey.startsWith(CUSTOMER_PREFIX) ? storedKey.slice(CUSTOMER_PREFIX.length) : storedKey;
}

/** `YYYY-MM-DD HH:MM:SS.mmm` in UTC, the DATETIME(3) format. */
export function formatSqlDate(date: Date): string {
  return date.toISOString().replace('T', ' ').replace('Z', '');
}

export function parseSqlDate(value: string): Date {
  return new Date(`${value.replace(' ', 'T')}Z`);
}

function parseTraits(json: string): TraitScores {
  const traits = emptyTraits();
  let stored: unknown;
  try {
    stored = JSON.parse(json);
  } catch {
    return traits;
  }
  if (typeof stored !== 'object' || stored === null) return traits;
  for (const [key, value] of Object.entries(stored)) {
    if (isTraitKey(key) && typeof value === 'number') traits[key] = value;
  }
  return traits;
}

function serialiseTraits(traits: TraitScores): string {
  const ordered = Object.fromEntries(ALL_TRAITS.map((trait: TraitKey) => [trait, traits[trait]]));
  return JSON.stringify(ordered);
}

/** Parameters in the column order used by the repository's INSERT. */
export function profileToParams(
  profile: Profile,
): [string, string, string, number, number, string, number, string | null] {
  return [
    storageKey(profile.kind, profile.subjectId),
    profile.kind,
    serialiseTraits(profile.traits),
    // The column predates the modes: 1 is MANUAL, 0 is AUTOMATIC.
    profile.mode === 'MANUAL' ? 1 : 0,
    // Kept as a whole number for the old column; `texts_weight` is the real, fractional count.
    Math.floor(profile.textsRead),
    formatSqlDate(profile.updatedAt),
    profile.textsRead,
    profile.automaticTraits ? serialiseTraits(profile.automaticTraits) : null,
  ];
}

export function rowToProfile(row: ProfileRow): Profile {
  return {
    subjectId: subjectIdOf(row.subject_id),
    kind: row.kind as SubjectKind,
    traits: parseTraits(row.traits),
    mode: row.manually_adjusted === 1 ? 'MANUAL' : 'AUTOMATIC',
    textsRead: Number(row.texts_weight),
    ...(row.ai_traits ? { automaticTraits: parseTraits(row.ai_traits) } : {}),
    updatedAt: parseSqlDate(row.updated_at),
  };
}

/** Parameters in the column order used by the repository's INSERT. */
export function changeToParams(
  id: string,
  change: ProfileChange,
  kind: SubjectKind = 'user',
): [string, string, string, number, number, string, string | null, string | null, string] {
  return [
    id,
    storageKey(kind, change.subjectId),
    change.trait,
    change.from,
    change.to,
    change.author.type,
    change.author.type === 'user' ? change.author.accountId : null,
    change.reason ?? null,
    formatSqlDate(change.at),
  ];
}

export function rowToChange(row: ProfileChangeRow): ProfileChange {
  const author: ChangeAuthor =
    row.author_type === 'user' && row.author_account_id
      ? { type: 'user', accountId: row.author_account_id }
      : { type: 'ai' };
  return {
    subjectId: subjectIdOf(row.subject_id),
    trait: row.trait as TraitKey,
    from: row.from_value,
    to: row.to_value,
    author,
    ...(row.reason ? { reason: row.reason } : {}),
    at: parseSqlDate(row.changed_at),
  };
}

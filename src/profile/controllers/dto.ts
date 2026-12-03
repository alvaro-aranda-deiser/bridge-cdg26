import type {
  ApplyPresetRequest,
  GetProfileRequest,
  ListPeopleRequest,
  PersonRowDto,
  ProfileChangeDto,
  ProfileDetailDto,
  SetTraitRequest,
} from '@contracts/profile/profile';
import { ValidationError } from '../../shared/domain/errors';
import { COLORS, type DiscColor, isTraitKey } from '../services/domain/disc';
import type { ProfileChange } from '../services/domain/profile';
import type { PersonRow, ProfileDetail } from '../services/profile.service';

/** Input validation and output mapping for the profile resolvers. */

const MAX_QUERY_LENGTH = 200;

function asRecord(payload: unknown): Record<string, unknown> {
  return typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
}

function isColor(value: unknown): value is DiscColor {
  return typeof value === 'string' && (COLORS as readonly string[]).includes(value);
}

function requireAccountId(record: Record<string, unknown>): string {
  const { accountId } = record;
  if (typeof accountId !== 'string' || accountId.length === 0 || accountId.length > 128) {
    throw new ValidationError('accountId is required');
  }
  return accountId;
}

export function parseListPeople(payload: unknown): ListPeopleRequest {
  const { query, color } = asRecord(payload);
  if (query !== undefined && (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH)) {
    throw new ValidationError('query must be a string of at most 200 characters');
  }
  if (color !== undefined && !isColor(color)) {
    throw new ValidationError('color must be one of D, I, S, C');
  }
  return {
    ...(query !== undefined ? { query } : {}),
    ...(color !== undefined ? { color } : {}),
  };
}

export function parseGetProfile(payload: unknown): GetProfileRequest {
  return { accountId: requireAccountId(asRecord(payload)) };
}

export function parseSetTrait(payload: unknown): SetTraitRequest {
  const record = asRecord(payload);
  const { trait, value } = record;
  if (typeof trait !== 'string' || !isTraitKey(trait)) throw new ValidationError('Unknown trait');
  if (typeof value !== 'number') throw new ValidationError('value must be a number');
  return { accountId: requireAccountId(record), trait, value };
}

export function parseApplyPreset(payload: unknown): ApplyPresetRequest {
  const record = asRecord(payload);
  if (!isColor(record.color)) throw new ValidationError('color must be one of D, I, S, C');
  return { accountId: requireAccountId(record), color: record.color };
}

export function toPersonRowDto(row: PersonRow): PersonRowDto {
  return {
    accountId: row.accountId,
    displayName: row.displayName,
    ...(row.avatarUrl ? { avatarUrl: row.avatarUrl } : {}),
    state: row.state,
    scores: row.scores,
    predominant: row.predominant,
    textsRead: row.textsRead,
  };
}

function toChangeDto(change: ProfileChange): ProfileChangeDto {
  return {
    trait: change.trait,
    from: change.from,
    to: change.to,
    author: change.author,
    ...(change.reason ? { reason: change.reason } : {}),
    at: change.at.toISOString(),
  };
}

export function toProfileDetailDto(detail: ProfileDetail): ProfileDetailDto {
  return {
    ...toPersonRowDto(detail),
    traits: detail.traits,
    guidance: detail.guidance.map((entry) => ({ ...entry, dos: [...entry.dos], donts: [...entry.donts] })),
    history: detail.history.map(toChangeDto),
  };
}

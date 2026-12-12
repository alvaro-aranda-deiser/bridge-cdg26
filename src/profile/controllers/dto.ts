import type {
  AssessmentQuestionDto,
  GetProfileRequest,
  ListPeopleRequest,
  PersonRowDto,
  ProfileDetailDto,
  ScoreAssessmentRequest,
  SetModeRequest,
  SetTraitsRequest,
} from '@contracts/profile/profile';
import { ValidationError } from '../../shared/domain/errors';
import { ALL_TRAITS, COLORS, type DiscColor, type TraitScores } from '../services/domain/disc';
import type { AssessmentQuestion } from '../services/domain/assessment';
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
  const { query, color, scope } = asRecord(payload);
  if (query !== undefined && (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH)) {
    throw new ValidationError('query must be a string of at most 200 characters');
  }
  if (color !== undefined && !isColor(color)) {
    throw new ValidationError('color must be one of D, I, S, C');
  }
  if (scope !== undefined && (typeof scope !== 'string' || scope.length > MAX_QUERY_LENGTH)) {
    throw new ValidationError('scope must be a string of at most 200 characters');
  }
  return {
    ...(query !== undefined ? { query } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(scope !== undefined ? { scope } : {}),
  };
}

export function parseGetProfile(payload: unknown): GetProfileRequest {
  return { accountId: requireAccountId(asRecord(payload)) };
}

export function parseSetTraits(payload: unknown): SetTraitsRequest {
  const record = asRecord(payload);
  const given = asRecord(record.traits);
  const traits = {} as TraitScores;
  for (const trait of ALL_TRAITS) {
    const value = given[trait];
    if (typeof value !== 'number') throw new ValidationError(`${trait} must be a number`);
    traits[trait] = value;
  }
  return { accountId: requireAccountId(record), traits };
}

export function parseSetMode(payload: unknown): SetModeRequest {
  const record = asRecord(payload);
  if (record.mode !== 'AUTOMATIC' && record.mode !== 'MANUAL') {
    throw new ValidationError('mode must be AUTOMATIC or MANUAL');
  }
  return { accountId: requireAccountId(record), mode: record.mode };
}

const MAX_ID_LENGTH = 32;

export function parseScoreAssessment(payload: unknown): ScoreAssessmentRequest {
  const record = asRecord(payload);
  if (!Array.isArray(record.answers) || record.answers.length > 100) {
    throw new ValidationError('answers must be a list');
  }
  const answers = record.answers.map((raw: unknown) => {
    const { questionId, most, least } = asRecord(raw);
    for (const value of [questionId, most, least]) {
      if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ID_LENGTH) {
        throw new ValidationError('each answer needs questionId, most and least');
      }
    }
    return { questionId: questionId as string, most: most as string, least: least as string };
  });
  return { accountId: requireAccountId(record), answers };
}

/** The questions without the trait each statement measures: the browser only needs what to show. */
export function toAssessmentQuestionDtos(questions: readonly AssessmentQuestion[]): AssessmentQuestionDto[] {
  return questions.map((question) => ({
    id: question.id,
    topic: question.topic,
    statements: question.statements.map((statement) => ({ id: statement.id, text: statement.text })),
  }));
}

export function toPersonRowDto(row: PersonRow): PersonRowDto {
  return {
    accountId: row.accountId,
    displayName: row.displayName,
    ...(row.avatarUrl ? { avatarUrl: row.avatarUrl } : {}),
    state: row.state,
    scores: row.scores,
    predominant: row.predominant,
    aboveAverage: row.aboveAverage,
    textsAnalysed: row.textsAnalysed,
    textsRead: row.textsRead,
    mode: row.mode,
    automaticAvailable: row.automaticAvailable,
  };
}

export function toProfileDetailDto(detail: ProfileDetail): ProfileDetailDto {
  return {
    ...toPersonRowDto(detail),
    traits: detail.traits,
    guidance: detail.guidance.map((entry) => ({ ...entry, dos: [...entry.dos], donts: [...entry.donts] })),
    automaticKept: detail.automaticKept,
    sources: detail.sources.map((source) => ({ sourceId: source.sourceId, texts: source.texts, weight: source.weight })),
  };
}

import type { ProgressDto } from '@contracts/progress/progress';
import { SUGGESTION_TYPES, type SuggestionType } from '../../coaching/services/domain/suggestion-type';
import { parseDiscColor } from '../../profile/services/domain/disc';
import { ValidationError } from '../../shared/domain/errors';
import type { LogConsultationInput, ProgressView } from '../services/progress.service';

const MAX_RECEIVER_ID_LENGTH = 128;

function optionalText(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new ValidationError(`${key} must be text`);
  return value;
}

/** Input of the `log-consultation` Rovo action: counters only, never the message. */
export function parseLogInput(payload: unknown): LogConsultationInput {
  const record = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};

  const receiverAccountId = optionalText(record, 'receiverAccountId')?.trim();
  if (receiverAccountId !== undefined && receiverAccountId.length > MAX_RECEIVER_ID_LENGTH) {
    throw new ValidationError('receiverAccountId is too long');
  }

  const colorText = optionalText(record, 'receiverColor')?.trim();
  const receiverColor = colorText ? parseDiscColor(colorText) : undefined;
  if (colorText && !receiverColor) throw new ValidationError(`Unknown colour "${colorText}": use D, I, S or C`);

  const list = optionalText(record, 'suggestions') ?? '';
  const tokens = list
    .replace(/call[\s-]+to[\s-]+action/gi, 'CALL_TO_ACTION')
    .split(/[\s,;]+/)
    .filter((token) => token.length > 0)
    .map((token) => token.toUpperCase());
  for (const token of tokens) {
    if (!(SUGGESTION_TYPES as readonly string[]).includes(token)) {
      throw new ValidationError(`Unknown suggestion type "${token}": use ${SUGGESTION_TYPES.join(', ')}`);
    }
  }

  return {
    ...(receiverAccountId ? { receiverAccountId } : {}),
    ...(receiverColor ? { receiverColor } : {}),
    suggestions: tokens as SuggestionType[],
  };
}

export function toProgressDto(view: ProgressView): ProgressDto {
  return {
    totalRequests: view.totalRequests,
    requestsLast30Days: view.requestsLast30Days,
    suggestionsPerMessage: view.suggestionsPerMessage,
    startingSuggestionsPerMessage: view.startingSuggestionsPerMessage,
    noChanges: { ...view.noChanges },
    months: view.months.map((month) => ({ start: month.start.toISOString(), messages: month.messages, average: month.average })),
    byColor: view.byColor.map((entry) => ({ ...entry })),
    // The account id stays in the backend: the screen only needs a name.
    improved: view.improved.map(({ displayName, avatarUrl, color, before, after, consultations }) => ({
      displayName,
      ...(avatarUrl ? { avatarUrl } : {}),
      ...(color ? { color } : {}),
      before,
      after,
      consultations,
    })),
    types: view.types.map((entry) => ({ ...entry })),
    congratulation: view.congratulation
      ? {
          displayName: view.congratulation.displayName,
          ...(view.congratulation.color ? { color: view.congratulation.color } : {}),
        }
      : null,
  };
}

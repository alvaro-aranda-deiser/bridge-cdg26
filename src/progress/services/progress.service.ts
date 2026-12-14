import { SUGGESTION_TYPES, type SuggestionType } from '../../coaching/services/domain/suggestion-type';
import type { DiscColor } from '../../profile/services/domain/disc';
import { ValidationError } from '../../shared/domain/errors';
import { buildProgress, type Congratulation, type ImprovedReceiver, type Progress } from './domain/progress';
import type { ConsultationRepository } from './ports/consultation.repository';
import type { ReceiverInfo, ReceiverNamesPort } from './ports/receiver-names.port';

/** The most recent consultations considered; more than enough for eight weeks. */
const HISTORY_LIMIT = 2000;
const MAX_RECEIVER_ID_LENGTH = 128;
const UNKNOWN_PERSON = 'Unknown person';

export interface LogConsultationInput {
  readonly receiverAccountId?: string;
  readonly receiverColor?: DiscColor;
  readonly suggestions: readonly SuggestionType[];
}

export interface ProgressView extends Omit<Progress, 'improved' | 'congratulation'> {
  readonly improved: (ImprovedReceiver & { displayName: string; avatarUrl?: string })[];
  readonly congratulation: (Congratulation & { displayName: string }) | null;
}

/** Use cases of "My progress". Everything is scoped to the author: there is no way to ask for someone else's. */
export class ProgressService {
  constructor(
    private readonly consultations: ConsultationRepository,
    private readonly names: ReceiverNamesPort,
    private readonly now: () => Date,
  ) {}

  async log(authorAccountId: string, input: LogConsultationInput): Promise<void> {
    const suggestions = [...new Set(input.suggestions)];
    for (const type of suggestions) {
      if (!SUGGESTION_TYPES.includes(type)) throw new ValidationError(`Unknown suggestion type "${type}"`);
    }
    const { receiverAccountId } = input;
    if (receiverAccountId !== undefined && receiverAccountId.length > MAX_RECEIVER_ID_LENGTH) {
      throw new ValidationError('receiverAccountId is too long');
    }
    await this.consultations.add({
      authorAccountId,
      ...(receiverAccountId ? { receiverAccountId } : {}),
      ...(input.receiverColor ? { receiverColor: input.receiverColor } : {}),
      suggestions,
      createdAt: this.now(),
    });
  }

  async getProgress(authorAccountId: string): Promise<ProgressView> {
    const progress = buildProgress(await this.consultations.listByAuthor(authorAccountId, HISTORY_LIMIT), this.now());
    const ids = [
      ...progress.improved.map((entry) => entry.receiverAccountId),
      ...(progress.congratulation ? [progress.congratulation.receiverAccountId] : []),
    ];
    const people = ids.length > 0 ? await this.names.lookup([...new Set(ids)]) : new Map<string, ReceiverInfo>();
    const nameOf = (id: string) => people.get(id)?.displayName ?? UNKNOWN_PERSON;
    return {
      ...progress,
      improved: progress.improved.map((entry) => {
        const avatarUrl = people.get(entry.receiverAccountId)?.avatarUrl;
        return { ...entry, displayName: nameOf(entry.receiverAccountId), ...(avatarUrl ? { avatarUrl } : {}) };
      }),
      congratulation: progress.congratulation
        ? { ...progress.congratulation, displayName: nameOf(progress.congratulation.receiverAccountId) }
        : null,
    };
  }
}

import { NotFoundError, ValidationError } from '../../shared/domain/errors';
import type { DiscColor } from '../../profile/services/domain/disc';
import type { ProfileState } from '../../profile/services/domain/profile-state';
import type { PersonRow, ProfileDetail, ProfileService } from '../../profile/services/profile.service';
import { RECEIVER_ADVICE } from './domain/receiver-advice';
import { STYLE_MATRIX, type StyleFit } from './domain/style-matrix';
import { SUGGESTION_TYPES, type SuggestionType } from './domain/suggestion-type';

const MAX_CANDIDATES = 5;
const MAX_QUERY_LENGTH = 200;

export interface Suggestion {
  readonly type: SuggestionType;
  readonly text: string;
}

export interface StyleReading {
  readonly author: DiscColor;
  readonly receiver: DiscColor;
  readonly fit: StyleFit;
  readonly tension: string;
  readonly tip: string;
}

export interface ReceiverSummary {
  readonly accountId: string;
  readonly displayName: string;
  readonly state: ProfileState;
  readonly predominant: DiscColor[];
}

export type CoachingAdvice =
  | {
      readonly kind: 'ADVICE';
      readonly receiver: ReceiverSummary;
      readonly suggestions: Suggestion[];
      /** Only when both people have a profile. */
      readonly style?: StyleReading;
      readonly notes: string[];
    }
  | { readonly kind: 'NO_PROFILE'; readonly receiver: ReceiverSummary }
  | { readonly kind: 'AMBIGUOUS'; readonly candidates: { accountId: string; displayName: string }[] }
  | { readonly kind: 'NOT_FOUND'; readonly query: string };

/** Turns the receiver's and the author's profiles into advice about how to write a message. It never sees the draft. */
export class CoachingService {
  constructor(private readonly profiles: ProfileService) {}

  async advise(authorAccountId: string, receiverQuery: string): Promise<CoachingAdvice> {
    const query = receiverQuery.trim();
    if (query.length === 0 || query.length > MAX_QUERY_LENGTH) {
      throw new ValidationError('Say who you are writing to, in up to 200 characters');
    }

    const matches = await this.profiles.listPeople({ query });
    if (matches.length === 0) return { kind: 'NOT_FOUND', query };

    const exact = matches.filter((row) => row.displayName.toLowerCase() === query.toLowerCase());
    const chosen = exact.length === 1 ? exact : matches;
    if (chosen.length > 1) {
      return {
        kind: 'AMBIGUOUS',
        candidates: chosen.slice(0, MAX_CANDIDATES).map(({ accountId, displayName }) => ({ accountId, displayName })),
      };
    }

    const [row] = chosen;
    if (!row) return { kind: 'NOT_FOUND', query };
    const receiver = await this.profiles.getProfile(row.accountId);
    const summary = summarise(receiver);
    const primary = receiver.predominant[0];
    if (receiver.state === 'NO_DATA' || !primary) return { kind: 'NO_PROFILE', receiver: summary };

    const author = await this.findAuthor(authorAccountId);
    const authorPrimary = author && author.state !== 'NO_DATA' ? author.predominant[0] : undefined;

    const notes: string[] = [];
    if (receiver.predominant.length > 1) {
      const others = receiver.predominant.slice(1).join(' and ');
      notes.push(`${receiver.displayName} also leans ${others}: keep the advice above, and soften it with that style.`);
    }
    if (!authorPrimary) {
      notes.push('Set your own profile to see where your style and theirs may clash.');
    }

    return {
      kind: 'ADVICE',
      receiver: summary,
      suggestions: SUGGESTION_TYPES.map((type) => ({ type, text: RECEIVER_ADVICE[primary][type] })),
      ...(authorPrimary ? { style: { author: authorPrimary, receiver: primary, ...STYLE_MATRIX[authorPrimary][primary] } } : {}),
      notes,
    };
  }

  private async findAuthor(accountId: string): Promise<ProfileDetail | undefined> {
    try {
      return await this.profiles.getProfile(accountId);
    } catch (error) {
      if (error instanceof NotFoundError) return undefined;
      throw error;
    }
  }
}

function summarise(row: PersonRow): ReceiverSummary {
  return { accountId: row.accountId, displayName: row.displayName, state: row.state, predominant: row.predominant };
}


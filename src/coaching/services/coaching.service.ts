import { NotFoundError, ValidationError } from '../../shared/domain/errors';
import { COLORS, type DiscColor } from '../../profile/services/domain/disc';
import { guidanceFor, type GuidanceEntry } from '../../profile/services/domain/guidance';
import type { ProfileMode } from '../../profile/services/domain/profile';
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
  /** MANUAL: set by hand. AUTOMATIC: built by the analysis, so `state` says how much it has read. */
  readonly mode: ProfileMode;
  /** How many texts the analysis has read for this person: the "evidence" the agent mentions. Never the texts. */
  readonly textsAnalysed: number;
  readonly predominant: DiscColor[];
}

export type CoachingAdvice =
  | {
      readonly kind: 'ADVICE';
      /** Absent when the advice was asked for by colours instead of by person. */
      readonly receiver?: ReceiverSummary;
      /** Colours the advice is based on, main one first. */
      readonly predominant: DiscColor[];
      readonly suggestions: Suggestion[];
      /** The same Do / Avoid advice the profile page shows, one entry per colour. `**x**` marks key words. */
      readonly guidance: GuidanceEntry[];
      /** Only when the author has a profile. */
      readonly style?: StyleReading;
      readonly notes: string[];
    }
  | { readonly kind: 'NO_PROFILE'; readonly receiver: ReceiverSummary }
  /** The profile exists but every colour is at the average: no style to adapt to. */
  | { readonly kind: 'BALANCED'; readonly receiver: ReceiverSummary }
  | { readonly kind: 'AMBIGUOUS'; readonly candidates: { accountId: string; displayName: string }[] }
  | { readonly kind: 'NOT_FOUND'; readonly query: string };

/** Who the message is for: a person by name, or just the colours that predominate in them. Colours win if both. */
export interface AdviceTarget {
  readonly receiver?: string | undefined;
  readonly colors?: readonly DiscColor[] | undefined;
}

/** Turns the receiver's and the author's profiles into advice about how to communicate with someone. It never sees the draft. */
export class CoachingService {
  constructor(private readonly profiles: ProfileService) {}

  async advise(authorAccountId: string, target: AdviceTarget): Promise<CoachingAdvice> {
    if (target.colors !== undefined) {
      return this.adviseForColors(authorAccountId, target.colors);
    }
    return this.adviseForPerson(authorAccountId, target.receiver ?? '');
  }

  private async adviseForColors(authorAccountId: string, colors: readonly DiscColor[]): Promise<CoachingAdvice> {
    const invalid = colors.length === 0 || new Set(colors).size !== colors.length;
    if (invalid || colors.some((color) => !(COLORS as readonly string[]).includes(color))) {
      throw new ValidationError('Give one to four different colours among D, I, S and C');
    }
    return this.build(authorAccountId, [...colors], undefined, 'The audience');
  }

  private async adviseForPerson(authorAccountId: string, receiverQuery: string): Promise<CoachingAdvice> {
    const query = receiverQuery.trim();
    if (query.length === 0 || query.length > MAX_QUERY_LENGTH) {
      throw new ValidationError('Say who you are communicating with (up to 200 characters) or which colours predominate in them');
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
    if (receiver.state === 'NO_DATA') return { kind: 'NO_PROFILE', receiver: summary };
    if (receiver.predominant.length === 0) return { kind: 'BALANCED', receiver: summary };
    return this.build(authorAccountId, receiver.predominant, summary, receiver.displayName, receiver.aboveAverage);
  }

  private async build(
    authorAccountId: string,
    predominant: DiscColor[],
    receiver: ReceiverSummary | undefined,
    subject: string,
    aboveAverage: readonly DiscColor[] = [],
  ): Promise<CoachingAdvice> {
    const [primary] = predominant;
    if (!primary) throw new ValidationError('Give at least one colour');

    const author = await this.findAuthor(authorAccountId);
    const authorPrimary = author && author.state !== 'NO_DATA' ? author.predominant[0] : undefined;

    const notes: string[] = [];
    if (predominant.length > 1) {
      notes.push(
        `${subject} also leans ${predominant.slice(1).join(' and ')}: keep the advice above, and soften it with that style.`,
      );
    }
    if (aboveAverage.length > 0) {
      notes.push(`${subject} is also above average in ${aboveAverage.join(' and ')}: let that style colour the message too.`);
    }
    if (!authorPrimary) {
      notes.push('Set your own profile to see where your style and theirs may clash.');
    }

    return {
      kind: 'ADVICE',
      ...(receiver ? { receiver } : {}),
      predominant,
      suggestions: SUGGESTION_TYPES.map((type) => ({ type, text: RECEIVER_ADVICE[primary][type] })),
      guidance: guidanceFor(predominant),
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
  return {
    accountId: row.accountId,
    displayName: row.displayName,
    state: row.state,
    mode: row.mode,
    textsAnalysed: row.textsAnalysed,
    predominant: row.predominant,
  };
}


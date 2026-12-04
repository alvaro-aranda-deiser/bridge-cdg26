import type { SuggestionType } from '../../../coaching/services/domain/suggestion-type';
import type { DiscColor } from '../../../profile/services/domain/disc';

/**
 * One time the coach reviewed a message of the author. Only counters are kept: who it was for, the colour that
 * predominates in them and which kinds of suggestion were given. The text of the message is never stored.
 */
export interface NewConsultation {
  readonly authorAccountId: string;
  readonly receiverAccountId?: string;
  readonly receiverColor?: DiscColor;
  /** No repeats. Empty means the message needed no changes. */
  readonly suggestions: readonly SuggestionType[];
  readonly createdAt: Date;
}

export interface Consultation extends NewConsultation {
  readonly id: string;
}

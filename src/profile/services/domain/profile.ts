import type { TraitKey, TraitScores } from './disc';

export type SubjectKind = 'user' | 'customer';

/** Who made a change to a profile. */
export type ChangeAuthor = { readonly type: 'user'; readonly accountId: string } | { readonly type: 'ai' };

/**
 * Who decides a profile. AUTOMATIC: the analysis builds it from what the person writes. MANUAL: someone set it by
 * hand and the analysis leaves it alone. Every profile starts AUTOMATIC (customers, which are never analysed, MANUAL).
 */
export type ProfileMode = 'AUTOMATIC' | 'MANUAL';

export interface Profile {
  readonly subjectId: string;
  readonly kind: SubjectKind;
  /** The traits in use: what the texts show in AUTOMATIC mode, what someone set in MANUAL mode. */
  readonly traits: TraitScores;
  readonly mode: ProfileMode;
  /** How many texts of this person the AI has read. Only a counter, never the texts. */
  readonly textsRead: number;
  /**
   * What the analysis had calculated when the profile went MANUAL, kept aside and unused. Switching back to
   * AUTOMATIC restores it, so the texts behind it are not analysed again. Only present while MANUAL.
   */
  readonly automaticTraits?: TraitScores;
  readonly updatedAt: Date;
}

/** How many texts of one source stand behind a profile. `weight` is what they count for in the confidence. */
export interface SourceTexts {
  readonly sourceId: string;
  readonly texts: number;
  readonly weight: number;
}

export interface ProfileChange {
  readonly subjectId: string;
  readonly trait: TraitKey;
  readonly from: number;
  readonly to: number;
  readonly author: ChangeAuthor;
  readonly reason?: string;
  readonly at: Date;
}

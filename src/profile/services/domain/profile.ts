import type { TraitKey, TraitScores } from './disc';

export type SubjectKind = 'user' | 'customer';

/** Who made a change to a profile. */
export type ChangeAuthor = { readonly type: 'user'; readonly accountId: string } | { readonly type: 'ai' };

export interface Profile {
  readonly subjectId: string;
  readonly kind: SubjectKind;
  readonly traits: TraitScores;
  readonly manuallyAdjusted: boolean;
  /** How many texts of this person the AI has read. Only a counter, never the texts. */
  readonly textsRead: number;
  readonly updatedAt: Date;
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

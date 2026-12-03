/** Contracts between the Custom UI and the profile resolvers. Dates travel as ISO strings. */

export type DiscColor = 'D' | 'I' | 'S' | 'C';

export type TraitKey =
  | 'direct'
  | 'decisive'
  | 'resultsOriented'
  | 'enthusiastic'
  | 'sociable'
  | 'persuasive'
  | 'patient'
  | 'collaborative'
  | 'consistent'
  | 'analytical'
  | 'precise'
  | 'systematic';

export type ProfileState = 'NO_DATA' | 'LEARNING' | 'STABLE';

export type ColorScoresDto = Record<DiscColor, number>;
export type TraitScoresDto = Record<TraitKey, number>;

export interface PersonRowDto {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly state: ProfileState;
  /** `null` while there is no data. */
  readonly scores: ColorScoresDto | null;
  readonly predominant: DiscColor[];
  readonly textsRead: number;
}

export type ChangeAuthorDto = { readonly type: 'user'; readonly accountId: string } | { readonly type: 'ai' };

export interface ProfileChangeDto {
  readonly trait: TraitKey;
  readonly from: number;
  readonly to: number;
  readonly author: ChangeAuthorDto;
  readonly reason?: string;
  readonly at: string;
}

export interface GuidanceDto {
  readonly color: DiscColor;
  readonly summary: string;
  readonly dos: string[];
  readonly donts: string[];
}

export interface ProfileDetailDto extends PersonRowDto {
  readonly traits: TraitScoresDto;
  /** How to write to this person, one entry per predominant colour. */
  readonly guidance: GuidanceDto[];
  /** Newest first. */
  readonly history: ProfileChangeDto[];
}

export interface ListPeopleRequest {
  readonly query?: string;
  readonly color?: DiscColor;
}

export interface GetProfileRequest {
  readonly accountId: string;
}

export interface SetTraitRequest {
  readonly accountId: string;
  readonly trait: TraitKey;
  readonly value: number;
}

export interface ApplyPresetRequest {
  readonly accountId: string;
  readonly color: DiscColor;
}

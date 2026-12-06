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
  /** Texts the AI has analysed, one each. */
  readonly textsAnalysed: number;
  /** Texts counted for the confidence, weighted: a page counts for less than a comment. */
  readonly textsRead: number;
  /** Someone set or adjusted this profile by hand. */
  readonly manuallyAdjusted: boolean;
}

/** Texts of one source behind a profile. `sourceId` is a Settings source id. */
export interface ProfileSourceDto {
  readonly sourceId: string;
  readonly texts: number;
  readonly weight: number;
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
  /** Where the analysed texts came from. */
  readonly sources: ProfileSourceDto[];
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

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

export type ProfileMode = 'AUTOMATIC' | 'MANUAL';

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
  /** Over the average without being predominant, highest first. */
  readonly aboveAverage: DiscColor[];
  /** Texts the AI has analysed, one each. */
  readonly textsAnalysed: number;
  /** Texts counted for the confidence, weighted: a page counts for less than a comment. */
  readonly textsRead: number;
  /** AUTOMATIC: the analysis builds the profile. MANUAL: it was set by hand and the analysis leaves it alone. */
  readonly mode: ProfileMode;
  /** Whether the analysis can build this kind of profile at all. Customers are manual only, for now. */
  readonly automaticAvailable: boolean;
}

/** Texts of one source behind a profile. `sourceId` is a Settings source id. */
export interface ProfileSourceDto {
  readonly sourceId: string;
  readonly texts: number;
  readonly weight: number;
}

export interface GuidanceDto {
  readonly color: DiscColor;
  /** `**double asterisks**` mark what to show in bold; nothing else is markup. */
  readonly summary: string;
  readonly dos: string[];
  readonly donts: string[];
}

export interface ProfileDetailDto extends PersonRowDto {
  readonly traits: TraitScoresDto;
  /** How to communicate with this person, one entry per predominant colour. */
  readonly guidance: GuidanceDto[];
  /** Where the analysed texts came from. In manual mode they are kept aside, no longer in use. */
  readonly sources: ProfileSourceDto[];
  /** In manual mode: what the analysis had calculated is kept aside, and switching to automatic restores it. */
  readonly automaticKept: boolean;
}

/** The answer to a list request: the rows, and whether there were more people than the list returns. */
export interface PeopleListDto {
  readonly people: PersonRowDto[];
  /** True when the list is only the first people of a bigger group, so the screen can say so. */
  readonly truncated: boolean;
}

export interface ListPeopleRequest {
  readonly query?: string;
  readonly color?: DiscColor;
  /** Narrows the list to one group: for customers, the key of the JSM project. Only ever narrows what the caller may see. */
  readonly scope?: string;
}

export interface GetProfileRequest {
  readonly accountId: string;
}

/** All twelve traits, in points: each 1 to 33 and adding up to 200 (see `points.ts`). */
export interface SetTraitsRequest {
  readonly accountId: string;
  readonly traits: TraitScoresDto;
}

export interface SetModeRequest {
  readonly accountId: string;
  readonly mode: ProfileMode;
}

/** One statement of the self-assessment. Which trait it measures is not sent: the backend scores the answers. */
export interface AssessmentStatementDto {
  readonly id: string;
  readonly text: string;
}

export interface AssessmentQuestionDto {
  readonly id: string;
  /** What the question is about, shown above its statements. */
  readonly topic: string;
  readonly statements: AssessmentStatementDto[];
}

/** The statement that describes the person most and the one that describes them least, for one question. */
export interface AssessmentAnswerDto {
  readonly questionId: string;
  readonly most: string;
  readonly least: string;
}

/** The answers are scored, never stored: only the resulting traits go back, for the editor to adjust and save. */
export interface ScoreAssessmentRequest {
  readonly accountId: string;
  readonly answers: AssessmentAnswerDto[];
}

export interface AssessmentResultDto {
  readonly traits: TraitScoresDto;
}

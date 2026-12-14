/** Contracts between the Custom UI and the "My progress" resolver. Dates travel as ISO strings. */

export type DiscColor = 'D' | 'I' | 'S' | 'C';

export type SuggestionType = 'STRUCTURE' | 'TONE' | 'LENGTH' | 'DETAIL' | 'CALL_TO_ACTION';

export interface MonthDto {
  /** First instant of the calendar month (UTC), as an ISO string. */
  readonly start: string;
  readonly messages: number;
  readonly average: number | null;
}

export interface ColorComparisonDto {
  readonly color: DiscColor;
  readonly before: number | null;
  readonly after: number | null;
}

export interface ImprovedDto {
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly color?: DiscColor;
  readonly before: number;
  readonly after: number;
  /** Messages to this person that went through the coach. */
  readonly consultations: number;
}

export interface TypeShareDto {
  readonly type: SuggestionType;
  readonly count: number;
  readonly percent: number;
}

export interface CongratulationDto {
  readonly displayName: string;
  readonly color?: DiscColor;
}

/** The caller's own progress. There is no request payload: it can never be about someone else. */
export interface ProgressDto {
  readonly totalRequests: number;
  readonly requestsLast30Days: number;
  readonly suggestionsPerMessage: number | null;
  readonly startingSuggestionsPerMessage: number | null;
  readonly noChanges: { readonly count: number; readonly of: number };
  readonly months: MonthDto[];
  readonly byColor: ColorComparisonDto[];
  readonly improved: ImprovedDto[];
  readonly types: TypeShareDto[];
  readonly congratulation: CongratulationDto | null;
}

/** The five kinds of suggestion Bridge can give about a message: a closed set, so advice stays predictable. */
export const SUGGESTION_TYPES = ['STRUCTURE', 'TONE', 'LENGTH', 'DETAIL', 'CALL_TO_ACTION'] as const;
export type SuggestionType = (typeof SUGGESTION_TYPES)[number];

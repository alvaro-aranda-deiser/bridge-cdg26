import { MAX_TRAIT_POINTS, MIN_TRAIT_POINTS, TOTAL_POINTS } from '@contracts/profile/points';
import type { DiscColor, PersonRowDto, ProfileState, TraitKey, TraitScoresDto } from '@contracts/profile/profile';

export { MAX_TRAIT_POINTS, MIN_TRAIT_POINTS, TOTAL_POINTS };

export const COLOR_ORDER: readonly DiscColor[] = ['D', 'I', 'S', 'C'];

/** Reading order of a 2x2 grid that mirrors the wheel: C top-left, D top-right, S bottom-left, I bottom-right. */
export const WHEEL_ORDER: readonly DiscColor[] = ['C', 'D', 'S', 'I'];

export const COLOR_META: Record<DiscColor, { name: string; hex: string; summary: string }> = {
  // Styles are always named with the noun (Dominance), never the adjective. Only a descriptive phrase uses adjectives.
  D: { name: 'Dominance', hex: '#C9372C', summary: 'Direct, decisive and results-driven.' },
  I: { name: 'Influence', hex: '#E2B203', summary: 'Enthusiastic, sociable and persuasive.' },
  S: { name: 'Steadiness', hex: '#22A06B', summary: 'Patient, collaborative and consistent.' },
  C: { name: 'Conscientiousness', hex: '#1D7AFC', summary: 'Analytical, precise and systematic.' },
};

/** The same one-line summary of each style, written to the person it describes (their own profile). */
export const SUMMARY_FOR_SELF: Record<DiscColor, string> = {
  D: 'You want the point and the decision. You value speed and clear ownership.',
  I: 'You respond to energy, people and the big picture. You value recognition and momentum.',
  S: 'You value stability, collaboration and being given time. You dislike abrupt change.',
  C: 'You want accuracy, evidence and a clear process. You value being right over being fast.',
};

/** One line on what helps when communicating with each style, for the DISC guide. The full guidance lives in the backend. */
export const COMMUNICATION_TIP: Record<DiscColor, string> = {
  D: 'Lead with the decision you need and say by when.',
  I: 'Open warmly and share the big picture first.',
  S: 'Give context for changes and allow time to answer.',
  C: 'Be precise: add data and steps, and let them check.',
};

export const TRAITS_BY_COLOR: Record<DiscColor, readonly TraitKey[]> = {
  D: ['direct', 'decisive', 'resultsOriented'],
  I: ['enthusiastic', 'sociable', 'persuasive'],
  S: ['patient', 'collaborative', 'consistent'],
  C: ['analytical', 'precise', 'systematic'],
};

export const TRAIT_LABEL: Record<TraitKey, string> = {
  direct: 'Direct',
  decisive: 'Decisive',
  resultsOriented: 'Results-oriented',
  enthusiastic: 'Enthusiastic',
  sociable: 'Sociable',
  persuasive: 'Persuasive',
  patient: 'Patient',
  collaborative: 'Collaborative',
  consistent: 'Consistent',
  analytical: 'Analytical',
  precise: 'Precise',
  systematic: 'Systematic',
};

/** The middle profile: every colour at 50, so 17, 17 and 16 points in each. Where editing an empty profile starts. */
export function balancedTraits(): TraitScoresDto {
  const traits = COLOR_ORDER.flatMap((color) => TRAITS_BY_COLOR[color]);
  const base = Math.floor(TOTAL_POINTS / traits.length);
  const perColour = Math.round((TOTAL_POINTS - base * traits.length) / COLOR_ORDER.length);
  return Object.fromEntries(
    COLOR_ORDER.flatMap((color) => TRAITS_BY_COLOR[color].map((trait, index) => [trait, base + (index < perColour ? 1 : 0)])),
  ) as TraitScoresDto;
}

export const STATE_META: Record<ProfileState, { label: string; appearance: 'default' | 'inprogress' | 'success' }> = {
  NO_DATA: { label: 'No data yet', appearance: 'default' },
  LEARNING: { label: 'Learning', appearance: 'inprogress' },
  STABLE: { label: 'Stable', appearance: 'success' },
};

/** Soft palette from the design: `bar` fills wedges and meters, `bg`/`fg` colour chips and tiles. */
export const COLOR_SOFT: Record<DiscColor, { bar: string; bg: string; fg: string }> = {
  D: { bar: '#FD9891', bg: '#FFECEB', fg: '#AE2E24' },
  I: { bar: '#F5CD47', bg: '#FFF7D6', fg: '#7F5F01' },
  S: { bar: '#7EE2B8', bg: '#DCFFF1', fg: '#216E4E' },
  C: { bar: '#85B8FF', bg: '#E9F2FF', fg: '#0055CC' },
};

/** Lozenge colours: Atlaskit's bold lozenge palette, which keeps the text readable on every background. */
export const COLOR_BOLD: Record<DiscColor, { bg: string; fg: string }> = {
  D: { bg: '#C9372C', fg: '#FFFFFF' },
  I: { bg: '#F5CD47', fg: '#172B4D' },
  S: { bg: '#1F845A', fg: '#FFFFFF' },
  C: { bg: '#0C66E4', fg: '#FFFFFF' },
};

export interface Confidence {
  readonly level: 0 | 1 | 2 | 3;
  readonly label: string;
  /** A profile set by hand has no confidence to measure: it shows its mode instead of the meter. */
  readonly manual?: boolean;
}

/** "1 text" or "5 texts". Every analysed text counts once here, whatever weight it has in the confidence. */
export function textsLabel(count: number): string {
  return `${count} ${count === 1 ? 'text' : 'texts'}`;
}

/** What each source of texts is called and its colour in the profile chart, apart from the four DISC colours. */
export const SOURCE_META: Record<string, { label: string; singular: string; plural: string; color: string }> = {
  'jira-comments': { label: 'Jira comments', singular: 'Jira comment', plural: 'Jira comments', color: '#6E5DC6' },
  'jsm-comments': { label: 'Service Management comments', singular: 'Service Management comment', plural: 'Service Management comments', color: '#2898BD' },
  'confluence-pages': { label: 'Confluence pages', singular: 'Confluence page', plural: 'Confluence pages', color: '#CD519D' },
  'loom-transcripts': { label: 'Loom videos', singular: 'Loom video', plural: 'Loom videos', color: '#E2B203' },
};

/**
 * How much Bridge trusts an automatic profile: none, low (some texts, no profile yet), medium (learning) or high
 * (stable). A manual profile is not measured: it is as good as what someone set.
 */
export function confidenceOf(person: Pick<PersonRowDto, 'state' | 'textsRead' | 'mode'>): Confidence {
  if (person.mode === 'MANUAL') {
    return person.state === 'NO_DATA' ? { level: 0, label: 'No data' } : { level: 0, label: 'Manual', manual: true };
  }
  if (person.state === 'STABLE') return { level: 3, label: 'High' };
  if (person.state === 'LEARNING') return { level: 2, label: 'Medium' };
  return person.textsRead > 0 ? { level: 1, label: 'Low' } : { level: 0, label: 'No data' };
}

/**
 * One line on what a profile rests on, for the table and the profile header. A profile with no data says so in either
 * mode (customers start manual, because nothing analyses them). Empty when "Manual" already says it all.
 */
export function basisLine(person: Pick<PersonRowDto, 'mode' | 'textsAnalysed' | 'state'>): string {
  if (person.mode === 'MANUAL') {
    if (person.textsAnalysed > 0) return `${textsLabel(person.textsAnalysed)} on hold`;
    return person.state === 'NO_DATA' ? 'Nothing yet' : '';
  }
  return person.textsAnalysed > 0 ? `${textsLabel(person.textsAnalysed)} analysed` : 'Nothing yet';
}

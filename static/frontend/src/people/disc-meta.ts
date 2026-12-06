import type { DiscColor, PersonRowDto, ProfileState, TraitKey } from '@contracts/profile/profile';

export const COLOR_ORDER: readonly DiscColor[] = ['D', 'I', 'S', 'C'];

export const COLOR_META: Record<DiscColor, { name: string; hex: string; summary: string }> = {
  D: { name: 'Dominance', hex: '#C9372C', summary: 'Direct, decisive and results-driven.' },
  I: { name: 'Influence', hex: '#E2B203', summary: 'Enthusiastic, sociable and persuasive.' },
  S: { name: 'Steadiness', hex: '#22A06B', summary: 'Patient, collaborative and consistent.' },
  C: { name: 'Conscientiousness', hex: '#1D7AFC', summary: 'Analytical, precise and systematic.' },
};

/** One line on what helps when writing to each style, for the DISC guide. The full guidance lives in the backend. */
export const WRITING_TIP: Record<DiscColor, string> = {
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

export interface Confidence {
  readonly level: 0 | 1 | 2 | 3;
  readonly label: string;
}

/** Texts are weighted, so a count can be fractional (a page counts for a fraction of a comment): show up to two decimals. */
export function formatTexts(count: number): string {
  return String(Math.round(count * 100) / 100);
}

/** How much Bridge trusts a profile: none, low (some texts, no profile yet), medium (learning) or high (stable). */
export function confidenceOf(person: Pick<PersonRowDto, 'state' | 'textsRead'>): Confidence {
  if (person.state === 'STABLE') return { level: 3, label: 'High' };
  if (person.state === 'LEARNING') return { level: 2, label: 'Medium' };
  return person.textsRead > 0 ? { level: 1, label: 'Low' } : { level: 0, label: 'No data' };
}

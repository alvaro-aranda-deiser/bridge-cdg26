import type { DiscColor, ProfileState, TraitKey } from '@contracts/profile/profile';

export const COLOR_ORDER: readonly DiscColor[] = ['D', 'I', 'S', 'C'];

export const COLOR_META: Record<DiscColor, { name: string; hex: string; summary: string }> = {
  D: { name: 'Dominance', hex: '#C9372C', summary: 'Direct, decisive and results-driven.' },
  I: { name: 'Influence', hex: '#E2B203', summary: 'Enthusiastic, sociable and persuasive.' },
  S: { name: 'Steadiness', hex: '#22A06B', summary: 'Patient, collaborative and consistent.' },
  C: { name: 'Conscientiousness', hex: '#1D7AFC', summary: 'Analytical, precise and systematic.' },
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

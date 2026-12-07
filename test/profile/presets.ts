import {
  ALL_TRAITS,
  type DiscColor,
  TOTAL_POINTS,
  TRAITS_BY_COLOR,
  type TraitKey,
  type TraitScores,
  pointsFromObservation,
} from '../../src/profile/services/domain/disc';
import type { ProfileService } from '../../src/profile/services/profile.service';

const ACTOR = { type: 'user', accountId: 'test-author' } as const;

/** Valid points in which `color` clearly leads: its traits are strong and the others are weak. */
export function presetPoints(color: DiscColor): TraitScores {
  const raw = Object.fromEntries(
    ALL_TRAITS.map((trait) => [trait, (TRAITS_BY_COLOR[color] as readonly string[]).includes(trait) ? 9 : 3]),
  ) as TraitScores;
  return pointsFromObservation(raw);
}

/** Valid points with the given traits fixed and the rest of the {@link TOTAL_POINTS} shared evenly among the others. */
export function pointsWith(fixed: Partial<TraitScores>): TraitScores {
  const rest = ALL_TRAITS.filter((trait) => fixed[trait] === undefined);
  const left = TOTAL_POINTS - Object.values(fixed).reduce((sum, value) => sum + value, 0);
  const result = {} as TraitScores;
  rest.forEach((trait: TraitKey, index) => {
    result[trait] = Math.floor(left / rest.length) + (index < left % rest.length ? 1 : 0);
  });
  return { ...result, ...fixed } as TraitScores;
}

/** Sets a person's profile by hand so `color` is clearly predominant. A shortcut for tests that need a profile. */
export async function applyPreset(service: ProfileService, accountId: string, color: DiscColor): Promise<void> {
  await service.setMode(accountId, 'MANUAL', ACTOR);
  await service.setTraits(accountId, presetPoints(color), ACTOR);
}

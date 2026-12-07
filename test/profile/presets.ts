import { ALL_TRAITS, type DiscColor, TRAITS_BY_COLOR } from '../../src/profile/services/domain/disc';
import type { ProfileService } from '../../src/profile/services/profile.service';

const ACTOR = { type: 'user', accountId: 'test-author' } as const;

/** Sets a person's profile by hand so `color` is clearly predominant. A shortcut for tests that need a profile. */
export async function applyPreset(service: ProfileService, accountId: string, color: DiscColor): Promise<void> {
  await service.setMode(accountId, 'MANUAL', ACTOR);
  for (const trait of ALL_TRAITS) {
    await service.setTrait(accountId, trait, (TRAITS_BY_COLOR[color] as readonly string[]).includes(trait) ? 9 : 3, ACTOR);
  }
}

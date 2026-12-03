import type { Profile, ProfileChange } from '../domain/profile';

/** Outbound port: persistence of profiles and their change history. */
export interface ProfileRepository {
  find(subjectId: string): Promise<Profile | undefined>;
  findMany(subjectIds: readonly string[]): Promise<Profile[]>;
  save(profile: Profile): Promise<void>;
  appendChange(change: ProfileChange): Promise<void>;
  /** Newest first. */
  listChanges(subjectId: string): Promise<ProfileChange[]>;
}

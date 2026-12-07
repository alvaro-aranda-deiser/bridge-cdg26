import type { Profile, ProfileChange, SourceTexts } from '../domain/profile';

/** Outbound port: persistence of profiles and their change history. */
export interface ProfileRepository {
  find(subjectId: string): Promise<Profile | undefined>;
  findMany(subjectIds: readonly string[]): Promise<Profile[]>;
  save(profile: Profile): Promise<void>;
  appendChange(change: ProfileChange): Promise<void>;
  /** Newest first. */
  listChanges(subjectId: string): Promise<ProfileChange[]>;
  /** Deletes a profile and the counters of the texts behind it. The change history stays. */
  remove(subjectId: string): Promise<void>;
  /** Adds to the count of texts of one source behind a profile. Only counters, never the texts. */
  addSourceTexts(subjectId: string, sourceId: string, texts: number, weight: number): Promise<void>;
  /** Texts behind each profile, by source. People with none are absent from the map. */
  listSourceTexts(subjectIds: readonly string[]): Promise<Map<string, SourceTexts[]>>;
}

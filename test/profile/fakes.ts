import type { Profile, ProfileChange, SourceTexts } from '../../src/profile/services/domain/profile';
import type { PeopleListing, PersonDirectoryPort, Person } from '../../src/profile/services/ports/person-directory.port';
import type { AnalysisResetPort } from '../../src/profile/services/ports/analysis-reset.port';
import type { ProfileRepository } from '../../src/profile/services/ports/profile.repository';

/** In-memory fake of the profile repository, used by service tests. */
export class InMemoryProfileRepository implements ProfileRepository {
  readonly profiles = new Map<string, Profile>();
  readonly changes: ProfileChange[] = [];
  readonly sourceTexts = new Map<string, Map<string, SourceTexts>>();

  async find(subjectId: string): Promise<Profile | undefined> {
    return this.profiles.get(subjectId);
  }

  async findMany(subjectIds: readonly string[]): Promise<Profile[]> {
    return subjectIds.flatMap((id) => {
      const profile = this.profiles.get(id);
      return profile ? [profile] : [];
    });
  }

  async save(profile: Profile): Promise<void> {
    this.profiles.set(profile.subjectId, profile);
  }

  async appendChange(change: ProfileChange): Promise<void> {
    this.changes.push(change);
  }

  async listChanges(subjectId: string): Promise<ProfileChange[]> {
    return this.changes.filter((c) => c.subjectId === subjectId).reverse();
  }

  async remove(subjectId: string): Promise<void> {
    this.profiles.delete(subjectId);
    this.sourceTexts.delete(subjectId);
  }

  async addSourceTexts(subjectId: string, sourceId: string, texts: number, weight: number): Promise<void> {
    const bySource = this.sourceTexts.get(subjectId) ?? new Map<string, SourceTexts>();
    const before = bySource.get(sourceId);
    bySource.set(sourceId, { sourceId, texts: (before?.texts ?? 0) + texts, weight: (before?.weight ?? 0) + weight });
    this.sourceTexts.set(subjectId, bySource);
  }

  async listSourceTexts(subjectIds: readonly string[]): Promise<Map<string, SourceTexts[]>> {
    const result = new Map<string, SourceTexts[]>();
    for (const id of subjectIds) {
      const bySource = this.sourceTexts.get(id);
      if (bySource) result.set(id, [...bySource.values()]);
    }
    return result;
  }
}

export class FakePersonDirectory implements PersonDirectoryPort {
  /** The scope each `listPeople` call asked for, in order. */
  readonly scopes: (string | undefined)[] = [];

  constructor(
    private readonly people: readonly Person[],
    /** People by scope (for example a project key). A scope that is not here lists nobody. */
    private readonly byScope: Readonly<Record<string, readonly string[]>> = {},
    /** Whether the directory says there are more people than the ones it lists. */
    private readonly truncated = false,
  ) {}

  async listPeople(scope?: string): Promise<PeopleListing> {
    this.scopes.push(scope);
    if (scope === undefined) return { people: [...this.people], truncated: this.truncated };
    const allowed = this.byScope[scope] ?? [];
    return { people: this.people.filter((person) => allowed.includes(person.accountId)), truncated: this.truncated };
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    return this.people.find((p) => p.accountId === accountId);
  }
}

/** Records which people had their analysis bookkeeping forgotten. */
export class FakeAnalysisReset implements AnalysisResetPort {
  readonly forgotten: string[] = [];

  async forgetSubject(subjectId: string): Promise<void> {
    this.forgotten.push(subjectId);
  }
}

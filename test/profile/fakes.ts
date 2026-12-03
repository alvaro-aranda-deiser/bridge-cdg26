import type { Profile, ProfileChange } from '../../src/profile/services/domain/profile';
import type { PersonDirectoryPort, Person } from '../../src/profile/services/ports/person-directory.port';
import type { ProfileRepository } from '../../src/profile/services/ports/profile.repository';

/** In-memory fake of the profile repository, used by service tests. */
export class InMemoryProfileRepository implements ProfileRepository {
  readonly profiles = new Map<string, Profile>();
  readonly changes: ProfileChange[] = [];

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
}

export class FakePersonDirectory implements PersonDirectoryPort {
  constructor(private readonly people: readonly Person[]) {}

  async listPeople(): Promise<Person[]> {
    return [...this.people];
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    return this.people.find((p) => p.accountId === accountId);
  }
}

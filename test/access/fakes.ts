import type { AccessPolicy, Group } from '../../src/access/services/domain/access-policy';
import type { AccessPolicyRepository, GroupDirectoryPort } from '../../src/access/services/ports/access.ports';

export class InMemoryAccessPolicyRepository implements AccessPolicyRepository {
  stored: AccessPolicy | undefined;

  async get(): Promise<AccessPolicy | undefined> {
    return this.stored;
  }

  async save(policy: AccessPolicy): Promise<void> {
    this.stored = policy;
  }
}

export class FakeGroupDirectory implements GroupDirectoryPort {
  callerLookups = 0;

  constructor(
    private readonly all: readonly Group[],
    private readonly caller: readonly string[] = [],
  ) {}

  async searchGroups(query: string): Promise<Group[]> {
    return this.all.filter((group) => group.name.toLowerCase().includes(query.toLowerCase()));
  }

  discoveryFails = false;

  async listDefaultCandidates(): Promise<Group[]> {
    if (this.discoveryFails) throw new Error('boom');
    return [...this.all];
  }

  async listCallerGroups(): Promise<Group[]> {
    this.callerLookups += 1;
    return this.all.filter((group) => this.caller.includes(group.id));
  }
}

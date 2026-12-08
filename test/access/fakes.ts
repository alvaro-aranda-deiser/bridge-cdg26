import type { AccessPolicy, Group } from '../../src/access/services/domain/access-policy';
import type { AccessPolicyRepository, GroupDirectoryPort } from '../../src/access/services/ports/access.ports';

export class InMemoryAccessPolicyRepository implements AccessPolicyRepository {
  stored: AccessPolicy | undefined;

  async get(): Promise<AccessPolicy | undefined> {
    const value = this.stored;
    this.reads += 1;
    if (this.reads === 1 && value === undefined) queueMicrotask(() => this.duringSeeding?.());
    return value;
  }

  /** Runs once, right after the first `get`, to play an admin saving in between. */
  duringSeeding: (() => void) | undefined;
  private reads = 0;

  async save(policy: AccessPolicy): Promise<void> {
    this.stored = policy;
  }

  async saveIfAbsent(policy: AccessPolicy): Promise<void> {
    this.stored ??= policy;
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
  /** `undefined` plays a failed lookup of the site name. */
  site: string | undefined = undefined;

  async getSiteName(): Promise<string | undefined> {
    return this.site;
  }


  async listDefaultCandidates(): Promise<Group[]> {
    if (this.discoveryFails) throw new Error('boom');
    return [...this.all];
  }

  async listCallerGroups(): Promise<Group[]> {
    this.callerLookups += 1;
    return this.all.filter((group) => this.caller.includes(group.id));
  }
}

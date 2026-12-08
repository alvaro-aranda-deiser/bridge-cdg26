import type { BridgeRole } from '../../shared/domain/access';
import { type AccessPolicy, EMPTY_POLICY, type Group, normalizeGroups, pickDefaultGroups, roleFor } from './domain/access-policy';
import type { AccessPolicyRepository, GroupDirectoryPort } from './ports/access.ports';

const MAX_RESULTS = 20;

/**
 * Which Jira groups run Bridge and which may use it. Who may call the admin use cases is decided by the controller's
 * guards; `roleOfCaller` is the one use case anybody may ask about themself.
 */
export class AccessPolicyService {
  constructor(
    private readonly repository: AccessPolicyRepository,
    private readonly groups: GroupDirectoryPort,
    private readonly now: () => Date,
  ) {}

  /**
   * The saved policy. Until an admin saves one, the first read seeds it with the default Jira groups so Bridge works
   * out of the box; once saved (even empty) it is never seeded again.
   */
  async getPolicy(): Promise<AccessPolicy> {
    return (await this.repository.get()) ?? (await this.seedDefaults());
  }

  private async seedDefaults(): Promise<AccessPolicy> {
    try {
      // Without the site name the first match is taken, so a failing lookup does not stop Bridge working out of the box.
      const siteName = await this.groups.getSiteName().catch(() => undefined);
      const defaults = pickDefaultGroups(await this.groups.listDefaultCandidates(), siteName);
      // Nothing found: store nothing, so the next read tries again.
      if (defaults.adminGroups.length === 0 && defaults.userGroups.length === 0) return EMPTY_POLICY;
      await this.repository.saveIfAbsent(defaults);
      // Someone may have saved a policy in the meantime: theirs wins.
      return (await this.repository.get()) ?? defaults;
    } catch (error) {
      console.warn('Could not look for the default groups:', error);
      return EMPTY_POLICY;
    }
  }

  async setPolicy(
    request: { readonly adminGroups: readonly Group[]; readonly userGroups: readonly Group[] },
    actorAccountId: string,
  ): Promise<AccessPolicy> {
    const policy: AccessPolicy = {
      adminGroups: normalizeGroups(request.adminGroups, 'admin'),
      userGroups: normalizeGroups(request.userGroups, 'user'),
      updatedBy: actorAccountId,
      updatedAt: this.now(),
    };
    await this.repository.save(policy);
    return policy;
  }

  async searchGroups(query: string): Promise<Group[]> {
    const text = query.trim();
    if (text === '') return [];
    return (await this.groups.searchGroups(text)).slice(0, MAX_RESULTS);
  }

  /** What the policy gives the current caller. Does not know about site admins: the access service adds them. */
  async roleOfCaller(): Promise<BridgeRole> {
    const policy = await this.getPolicy();
    // Nothing listed means nobody can match, so Jira is not even asked.
    if (policy.adminGroups.length === 0 && policy.userGroups.length === 0) return 'NONE';
    const memberOf = await this.groups.listCallerGroups();
    return roleFor(policy, memberOf.map((group) => group.id));
  }
}

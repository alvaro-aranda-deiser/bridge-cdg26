import type { AccessPolicy, Group } from '../domain/access-policy';

/** Outbound port: where the access policy is kept. */
export interface AccessPolicyRepository {
  /** `undefined` until an admin saves the policy for the first time. */
  get(): Promise<AccessPolicy | undefined>;
  save(policy: AccessPolicy): Promise<void>;
  /** Saves only when nothing is saved yet, so seeding the defaults can never overwrite what an admin saved. */
  saveIfAbsent(policy: AccessPolicy): Promise<void>;
}

/** Outbound port: the Jira groups. */
export interface GroupDirectoryPort {
  /** Groups whose name contains the text, for the admin picking them. */
  searchGroups(query: string): Promise<Group[]>;
  /** The name of the Jira site (the first part of its address), `undefined` when it cannot be told. */
  getSiteName(): Promise<string | undefined>;
  /** Jira groups that may be the default admins or users, found without a person behind (it runs for anyone). */
  listDefaultCandidates(): Promise<Group[]>;
  /** The groups the current caller belongs to. */
  listCallerGroups(): Promise<Group[]>;
}

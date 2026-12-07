/**
 * What the caller is in Bridge: an admin (edits any profile, changes Settings and Access), a user (sees everyone,
 * edits only themself) or nobody (cannot use Bridge at all).
 */
export type BridgeRole = 'ADMIN' | 'USER' | 'NONE';

/** What the caller may do in Bridge, as decided in the backend from the Bridge access groups and their JSM permissions. */
export interface Access {
  readonly role: BridgeRole;
  /** A Jira site admin (the "Administer Jira" permission). Only they decide who runs Bridge, whatever the groups say. */
  readonly isSiteAdmin: boolean;
  /** JSM service desks (ids) where the caller is an agent. Unlocks the customers of those desks, and only those. */
  readonly agentServiceDeskIds: readonly string[];
}

/** Anything that can tell what the *current* caller may do. Implemented by the user entity. */
export interface AccessProvider {
  getAccess(): Promise<Access>;
}

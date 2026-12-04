/** What the caller may do in Bridge, as decided in the backend from their Jira and JSM permissions. */
export interface Access {
  /** Site administrators of Jira. Unlocks Settings. */
  readonly isBridgeAdmin: boolean;
  /** JSM service desks (ids) where the caller is an agent. Unlocks the customers of those desks, and only those. */
  readonly agentServiceDeskIds: readonly string[];
}

/** Anything that can tell what the *current* caller may do. Implemented by the user entity. */
export interface AccessProvider {
  getAccess(): Promise<Access>;
}

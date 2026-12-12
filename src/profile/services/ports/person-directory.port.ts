export interface Person {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
}

/** Outbound port: the people who can have a profile (Jira users). */
export interface PersonDirectoryPort {
  /** `scope` narrows the list to one group, such as a JSM project; a directory without groups ignores it. */
  listPeople(scope?: string): Promise<Person[]>;
  getPerson(accountId: string): Promise<Person | undefined>;
}

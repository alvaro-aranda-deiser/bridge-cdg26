export interface Person {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
}

/** The people a directory listed, and whether it left some out because there were more than it lists at once. */
export interface PeopleListing {
  readonly people: Person[];
  readonly truncated: boolean;
}

/** Outbound port: the people who can have a profile (Jira users). */
export interface PersonDirectoryPort {
  /** `scope` narrows the list to one group, such as a JSM project; a directory without groups ignores it. */
  listPeople(scope?: string): Promise<PeopleListing>;
  getPerson(accountId: string): Promise<Person | undefined>;
}

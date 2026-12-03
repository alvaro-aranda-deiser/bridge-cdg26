export interface Person {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
}

/** Outbound port: the people who can have a profile (Jira users). */
export interface PersonDirectoryPort {
  listPeople(): Promise<Person[]>;
  getPerson(accountId: string): Promise<Person | undefined>;
}

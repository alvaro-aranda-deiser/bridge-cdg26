/** A Forge SQL migration. Each entity owns its list; `src/migrations.ts` runs them all in order. */
export interface Migration {
  readonly name: string;
  readonly sql: string;
}

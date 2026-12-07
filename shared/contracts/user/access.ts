/** What the caller may see, so the UI can show the right tabs. The backend enforces it either way. */
export interface AccessResponse {
  readonly accountId: string;
  /** ADMIN edits anything, USER sees everyone and edits only themself, NONE cannot use Bridge. */
  readonly role: 'ADMIN' | 'USER' | 'NONE';
  /** A Jira site admin: the only ones who see the Access admin page. */
  readonly isSiteAdmin: boolean;
  readonly isJsmAgent: boolean;
}

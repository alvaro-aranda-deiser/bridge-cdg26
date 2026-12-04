/** Outbound port: is the current caller a Jira site administrator? */
export interface SiteAdminPort {
  isSiteAdmin(): Promise<boolean>;
}

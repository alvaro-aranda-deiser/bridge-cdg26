export interface CurrentUser {
  readonly accountId: string;
  readonly displayName: string;
}

/** Outbound port: who is the user making the current request. */
export interface CurrentUserPort {
  getCurrentUser(): Promise<CurrentUser>;
}

import type { CurrentUser, CurrentUserPort } from './ports/current-user.port';

/** Walking skeleton use case: proves controller -> service -> infrastructure end to end. */
export class WhoAmIService {
  constructor(private readonly currentUser: CurrentUserPort) {}

  async whoAmI(): Promise<CurrentUser> {
    const user = await this.currentUser.getCurrentUser();
    return { accountId: user.accountId, displayName: user.displayName };
  }
}

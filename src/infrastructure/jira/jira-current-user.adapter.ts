import api, { route } from '@forge/api';
import { UpstreamError } from '../../services/domain/errors';
import type { CurrentUser, CurrentUserPort } from '../../services/ports/current-user.port';

interface JiraMyselfResponse {
  accountId: string;
  displayName: string;
}

/** Adapter: current user from the Jira REST API, always as the calling user. */
export class JiraCurrentUserAdapter implements CurrentUserPort {
  async getCurrentUser(): Promise<CurrentUser> {
    const response = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (!response.ok) {
      throw new UpstreamError(`Jira /myself failed`, response.status);
    }
    const body = (await response.json()) as JiraMyselfResponse;
    return { accountId: body.accountId, displayName: body.displayName };
  }
}

import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { SubjectDirectoryPort } from '../services/ports/analysis.ports';

interface JiraUser {
  accountId: string;
  accountType: string;
  active: boolean;
}

const PAGE_SIZE = 100;
/** Safety net so a huge site cannot make one run list users forever. */
const MAX_PAGES = 50;

/**
 * Adapter: the people to build profiles for are the active, human Jira users. It reads as the app because a job
 * has no signed-in user. `accountType` filters out apps and bots, which are never analysed.
 */
export class JiraSubjectDirectoryAdapter implements SubjectDirectoryPort {
  async listSubjectIds(): Promise<string[]> {
    const ids: string[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const startAt = page * PAGE_SIZE;
      const response = await api
        .asApp()
        .requestJira(route`/rest/api/3/users/search?startAt=${startAt}&maxResults=${PAGE_SIZE}`);
      if (!response.ok) throw new UpstreamError('Jira users search failed', response.status);

      const users = (await response.json()) as JiraUser[];
      ids.push(...users.filter((user) => user.accountType === 'atlassian' && user.active).map((user) => user.accountId));
      if (users.length < PAGE_SIZE) break;
    }
    return ids;
  }
}

import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import { sharpAvatarUrl } from '../../shared/infrastructure/avatar-url';
import type { Person, PersonDirectoryPort } from '../services/ports/person-directory.port';

interface JiraUser {
  accountId: string;
  accountType: string;
  active: boolean;
  displayName: string;
  avatarUrls?: Record<string, string>;
}

const PAGE_SIZE = 100;
/** Safety net so a huge site cannot make one request run forever. */
const MAX_PAGES = 20;

function toPerson(user: JiraUser): Person {
  const avatarUrl = sharpAvatarUrl(user.avatarUrls?.['48x48']);
  return {
    accountId: user.accountId,
    displayName: user.displayName,
    ...(avatarUrl ? { avatarUrl } : {}),
  };
}

/** Adapter: the people who can have a profile are the active, human Jira users the caller can see. */
export class JiraPersonDirectoryAdapter implements PersonDirectoryPort {
  async listPeople(): Promise<Person[]> {
    const people: Person[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const startAt = page * PAGE_SIZE;
      const response = await api
        .asUser()
        .requestJira(route`/rest/api/3/users/search?startAt=${startAt}&maxResults=${PAGE_SIZE}`);
      if (!response.ok) throw new UpstreamError('Jira users search failed', response.status);

      const users = (await response.json()) as JiraUser[];
      people.push(...users.filter((u) => u.accountType === 'atlassian' && u.active).map(toPerson));
      if (users.length < PAGE_SIZE) break;
    }
    return people;
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    const response = await api.asUser().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new UpstreamError('Jira user lookup failed', response.status);

    const user = (await response.json()) as JiraUser;
    return user.accountType === 'atlassian' && user.active ? toPerson(user) : undefined;
  }
}

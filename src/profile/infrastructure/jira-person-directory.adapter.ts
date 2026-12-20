import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import { sharpAvatarUrl } from '../../shared/infrastructure/avatar-url';
import type { PeopleListing, Person, PersonDirectoryPort } from '../services/ports/person-directory.port';

interface JiraUser {
  accountId: string;
  accountType: string;
  active: boolean;
  displayName: string;
  avatarUrls?: Record<string, string>;
}

const PAGE_SIZE = 100;
/** The most people one listing returns, so a site with thousands of users still loads fast. */
const MAX_PEOPLE = 500;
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
  async listPeople(): Promise<PeopleListing> {
    const people: Person[] = [];
    let reachedEnd = false;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const startAt = page * PAGE_SIZE;
      const response = await api
        .asUser()
        .requestJira(route`/rest/api/3/users/search?startAt=${startAt}&maxResults=${PAGE_SIZE}`);
      if (!response.ok) throw new UpstreamError('Jira users search failed', response.status);

      const users = (await response.json()) as JiraUser[];
      people.push(...users.filter((u) => u.accountType === 'atlassian' && u.active).map(toPerson));
      if (users.length < PAGE_SIZE) {
        reachedEnd = true;
        break;
      }
      // One person past the limit is enough to know there are more.
      if (people.length > MAX_PEOPLE) break;
    }
    return { people: people.slice(0, MAX_PEOPLE), truncated: people.length > MAX_PEOPLE || !reachedEnd };
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    const response = await api.asUser().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new UpstreamError('Jira user lookup failed', response.status);

    const user = (await response.json()) as JiraUser;
    return user.accountType === 'atlassian' && user.active ? toPerson(user) : undefined;
  }
}

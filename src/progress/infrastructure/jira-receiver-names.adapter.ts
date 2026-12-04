import api, { route } from '@forge/api';
import type { ReceiverNamesPort } from '../services/ports/receiver-names.port';

interface JiraUser {
  accountId: string;
  displayName: string;
}

interface BulkResponse {
  values?: JiraUser[];
}

const MAX_IDS = 50;

/** Adapter: display names through Jira's bulk user lookup. A person Jira will not show is just left out. */
export class JiraReceiverNamesAdapter implements ReceiverNamesPort {
  async displayNames(accountIds: readonly string[]): Promise<Map<string, string>> {
    const names = new Map<string, string>();
    const ids = accountIds.slice(0, MAX_IDS);
    if (ids.length === 0) return names;
    const query = new URLSearchParams([...ids.map((id): [string, string] => ['accountId', id]), ['maxResults', String(MAX_IDS)]]);
    const response = await api.asUser().requestJira(route`/rest/api/3/user/bulk?${query}`);
    if (!response.ok) return names;
    for (const user of ((await response.json()) as BulkResponse).values ?? []) names.set(user.accountId, user.displayName);
    return names;
  }
}

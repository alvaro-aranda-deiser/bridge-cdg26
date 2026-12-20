import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { Group } from '../services/domain/access-policy';
import type { GroupDirectoryPort } from '../services/ports/access.ports';

interface GroupBean {
  groupId?: string | null;
  name?: string | null;
}

const PICKER_LIMIT = 20;
/**
 * Enough to find the groups of Jira administrators, of the organization administrators and of all Jira users,
 * whatever the site calls them.
 */
const DEFAULT_QUERIES = ['jira-admin', 'administrators', 'org-admins', 'jira-users'];

/** Adapter: Jira groups, always as the calling user. */
export class JiraGroupDirectoryAdapter implements GroupDirectoryPort {
  async searchGroups(query: string): Promise<Group[]> {
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/groups/picker?query=${query}&maxResults=${PICKER_LIMIT}`);
    if (!response.ok) throw new UpstreamError('Jira group search failed', response.status);
    const body = (await response.json()) as { groups?: GroupBean[] };
    return toGroups(body.groups ?? []);
  }

  async getSiteName(): Promise<string | undefined> {
    const response = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    if (!response.ok) throw new UpstreamError('Jira server info failed', response.status);
    const { baseUrl } = (await response.json()) as { baseUrl?: string };
    return baseUrl ? new URL(baseUrl).hostname.split('.')[0]?.toLowerCase() : undefined;
  }

  async listDefaultCandidates(): Promise<Group[]> {
    const found = new Map<string, Group>();
    for (const query of DEFAULT_QUERIES) {
      const response = await api
        .asApp()
        .requestJira(route`/rest/api/3/groups/picker?query=${query}&maxResults=${PICKER_LIMIT}`);
      if (!response.ok) throw new UpstreamError('Jira group search failed', response.status);
      const body = (await response.json()) as { groups?: GroupBean[] };
      for (const group of toGroups(body.groups ?? [])) found.set(group.id, group);
    }
    return [...found.values()];
  }

  async listCallerGroups(): Promise<Group[]> {
    const me = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (!me.ok) throw new UpstreamError('Jira /myself failed', me.status);
    const { accountId } = (await me.json()) as { accountId: string };
    const response = await api.asUser().requestJira(route`/rest/api/3/user/groups?accountId=${accountId}`);
    if (!response.ok) throw new UpstreamError('Jira group membership lookup failed', response.status);
    return toGroups((await response.json()) as GroupBean[]);
  }
}

function toGroups(beans: readonly GroupBean[]): Group[] {
  return beans.flatMap((bean) => (bean.groupId && bean.name ? [{ id: bean.groupId, name: bean.name }] : []));
}

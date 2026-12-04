import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { ServiceDesk, ServiceDeskAccessPort } from '../services/ports/service-desk-access.port';

interface ServiceDeskPage {
  values?: { id: string; projectKey: string }[];
  isLastPage?: boolean;
}

const PAGE_SIZE = 50;
const MAX_PAGES = 4;
/** The customers operation is experimental and rejects requests without this header. */
const EXPERIMENTAL = { 'X-ExperimentalApi': 'opt-in' };

/**
 * Adapter. JSM has no documented "is this user an agent" call, so a caller counts as an agent of a desk when
 * Jira lets them list that desk's customers (a permission customers do not have). [VERIFY live with an agent
 * and a customer account.] A failure that is not a clear "no" is raised, never read as a "yes".
 */
export class JsmServiceDeskAccessAdapter implements ServiceDeskAccessPort {
  async listAgentServiceDesks(): Promise<ServiceDesk[]> {
    const desks = await this.listVisibleServiceDesks();
    const flags = await Promise.all(desks.map((desk) => this.canListCustomers(desk.id)));
    return desks.filter((_, index) => flags[index]);
  }

  private async listVisibleServiceDesks(): Promise<ServiceDesk[]> {
    const desks: ServiceDesk[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const start = page * PAGE_SIZE;
      const response = await api
        .asUser()
        .requestJira(route`/rest/servicedeskapi/servicedesk?start=${start}&limit=${PAGE_SIZE}`);
      // No JSM on the site, or no access at all: there are no desks to be an agent of.
      if (response.status === 403 || response.status === 404) return [];
      if (!response.ok) throw new UpstreamError('JSM service desk listing failed', response.status);

      const body = (await response.json()) as ServiceDeskPage;
      desks.push(...(body.values ?? []).map(({ id, projectKey }) => ({ id, projectKey })));
      if (body.isLastPage !== false) break;
    }
    return desks;
  }

  private async canListCustomers(serviceDeskId: string): Promise<boolean> {
    const response = await api
      .asUser()
      .requestJira(route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/customer?limit=1`, { headers: EXPERIMENTAL });
    if (response.ok) return true;
    if ([401, 403, 404].includes(response.status)) return false;
    throw new UpstreamError('JSM customer permission check failed', response.status);
  }
}

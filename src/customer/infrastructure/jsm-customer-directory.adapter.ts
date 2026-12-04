import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { Person, PersonDirectoryPort } from '../../profile/services/ports/person-directory.port';
import type { ServiceDeskAccessPort } from '../../user/services/ports/service-desk-access.port';

interface JsmCustomer {
  accountId?: string;
  displayName?: string;
  active?: boolean;
  avatarUrls?: Record<string, string>;
  _links?: { avatarUrls?: Record<string, string> };
}

interface CustomerPage {
  values?: JsmCustomer[];
  isLastPage?: boolean;
}

const PAGE_SIZE = 50;
const MAX_PAGES = 20;
const EXPERIMENTAL = { 'X-ExperimentalApi': 'opt-in' };

function toPerson(customer: JsmCustomer): Person | undefined {
  if (!customer.accountId || !customer.displayName || customer.active === false) return undefined;
  const avatarUrl = (customer.avatarUrls ?? customer._links?.avatarUrls)?.['48x48'];
  return { accountId: customer.accountId, displayName: customer.displayName, ...(avatarUrl ? { avatarUrl } : {}) };
}

/**
 * Adapter: the customers of the service desks where the caller is an agent, and no others. Scoping is done here
 * as well as by Jira, so a customer outside the caller's desks can never be listed or fetched.
 */
export class JsmCustomerDirectoryAdapter implements PersonDirectoryPort {
  constructor(private readonly desks: ServiceDeskAccessPort) {}

  async listPeople(): Promise<Person[]> {
    const byId = new Map<string, Person>();
    for (const desk of await this.desks.listAgentServiceDesks()) {
      for (const person of await this.listDeskCustomers(desk.id)) byId.set(person.accountId, person);
    }
    return [...byId.values()];
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    return (await this.listPeople()).find((person) => person.accountId === accountId);
  }

  private async listDeskCustomers(serviceDeskId: string): Promise<Person[]> {
    const people: Person[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const start = page * PAGE_SIZE;
      const response = await api
        .asUser()
        .requestJira(route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/customer?start=${start}&limit=${PAGE_SIZE}`, {
          headers: EXPERIMENTAL,
        });
      if (!response.ok) throw new UpstreamError('JSM customer listing failed', response.status);

      const body = (await response.json()) as CustomerPage;
      people.push(...(body.values ?? []).flatMap((customer) => toPerson(customer) ?? []));
      if (body.isLastPage !== false) break;
    }
    return people;
  }
}

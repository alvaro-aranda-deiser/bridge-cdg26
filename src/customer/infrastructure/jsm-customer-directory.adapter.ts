import api, { assumeTrustedRoute, route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import { sharpAvatarUrl } from '../../shared/infrastructure/avatar-url';
import type { PeopleListing, Person, PersonDirectoryPort } from '../../profile/services/ports/person-directory.port';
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

interface BulkUsers {
  values?: { accountId?: string; accountType?: string }[];
}

const BULK_SIZE = 100;
const PAGE_SIZE = 50;
/** The most customers one listing returns, so a project with thousands of customers still loads fast. */
const MAX_CUSTOMERS = 200;
const MAX_PAGES = 20;
const EXPERIMENTAL = { 'X-ExperimentalApi': 'opt-in' };

function toPerson(customer: JsmCustomer): Person | undefined {
  if (!customer.accountId || !customer.displayName || customer.active === false) return undefined;
  const avatarUrl = sharpAvatarUrl((customer.avatarUrls ?? customer._links?.avatarUrls)?.['48x48']);
  return { accountId: customer.accountId, displayName: customer.displayName, ...(avatarUrl ? { avatarUrl } : {}) };
}

/**
 * Adapter: the customers of the service desks where the caller is an agent, and no others. Scoping is done here
 * as well as by Jira, so a customer outside the caller's desks can never be listed or fetched. Only portal
 * customers (Jira account type "customer") are kept: staff who are also added to a desk as customers already
 * have a profile under People.
 */
export class JsmCustomerDirectoryAdapter implements PersonDirectoryPort {
  constructor(private readonly desks: ServiceDeskAccessPort) {}

  /** `scope` is a project key: only that desk is listed, and only when the caller is an agent of it. */
  async listPeople(scope?: string): Promise<PeopleListing> {
    const byId = new Map<string, Person>();
    let more = false;
    const desks = await this.desks.listAgentServiceDesks();
    for (const desk of scope === undefined ? desks : desks.filter((candidate) => candidate.projectKey === scope)) {
      const listed = await this.listDeskCustomers(desk.id);
      for (const person of listed.people) byId.set(person.accountId, person);
      if (!listed.complete) more = true;
      // One customer past the limit is enough to know there are more.
      if (byId.size > MAX_CUSTOMERS) {
        more = true;
        break;
      }
    }
    const customers = await this.onlyPortalCustomers([...byId.values()]);
    return { people: customers.slice(0, MAX_CUSTOMERS), truncated: more || customers.length > MAX_CUSTOMERS };
  }

  async getPerson(accountId: string): Promise<Person | undefined> {
    return (await this.listPeople()).people.find((person) => person.accountId === accountId);
  }

  /** Asks Jira for the account type of each person, in batches, and keeps those that are portal customers. */
  private async onlyPortalCustomers(people: Person[]): Promise<Person[]> {
    const customerIds = new Set<string>();
    for (let start = 0; start < people.length; start += BULK_SIZE) {
      const ids = people.slice(start, start + BULK_SIZE).map((person) => `accountId=${encodeURIComponent(person.accountId)}`);
      const response = await api
        .asUser()
        .requestJira(assumeTrustedRoute(`/rest/api/3/user/bulk?maxResults=${BULK_SIZE}&${ids.join('&')}`));
      if (!response.ok) throw new UpstreamError('Jira user lookup failed', response.status);

      const body = (await response.json()) as BulkUsers;
      for (const user of body.values ?? []) {
        if (user.accountId && user.accountType === 'customer') customerIds.add(user.accountId);
      }
    }
    return people.filter((person) => customerIds.has(person.accountId));
  }

  /** `complete` is false when it stopped before the last page, because it already had more than the limit. */
  private async listDeskCustomers(serviceDeskId: string): Promise<{ people: Person[]; complete: boolean }> {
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
      if (body.isLastPage !== false) return { people, complete: true };
      if (people.length > MAX_CUSTOMERS) break;
    }
    return { people, complete: false };
  }
}

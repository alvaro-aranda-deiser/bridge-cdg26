import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { ServiceProjectsPort } from '../services/ports/analysis.ports';

interface ServiceDeskPage {
  values?: { projectKey?: string }[];
  isLastPage?: boolean;
}

const PAGE_SIZE = 50;
const MAX_PAGES = 20;
const CACHE_MS = 10 * 60_000;

/**
 * Adapter. The Teamwork Graph does not say which project a work item is in or what kind it is, so the key
 * prefix of a work item is matched against the service projects JSM reports (as the app). The list changes
 * rarely, so it is cached for a few minutes. No JSM on the site means no service projects.
 */
export class JsmServiceProjectsAdapter implements ServiceProjectsPort {
  private cache: { keys: ReadonlySet<string>; at: number } | undefined;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async listServiceProjectKeys(): Promise<ReadonlySet<string>> {
    const nowMs = this.now().getTime();
    if (this.cache && nowMs - this.cache.at < CACHE_MS) return this.cache.keys;

    const keys = new Set<string>();
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const start = page * PAGE_SIZE;
      const response = await api.asApp().requestJira(route`/rest/servicedeskapi/servicedesk?start=${start}&limit=${PAGE_SIZE}`);
      if (response.status === 403 || response.status === 404) break;
      if (!response.ok) throw new UpstreamError('JSM service desk listing failed', response.status);
      const body = (await response.json()) as ServiceDeskPage;
      for (const desk of body.values ?? []) {
        if (desk.projectKey) keys.add(desk.projectKey);
      }
      if (body.isLastPage !== false) break;
    }
    console.log(`Service projects found: ${keys.size}`);
    this.cache = { keys, at: nowMs };
    return keys;
  }
}

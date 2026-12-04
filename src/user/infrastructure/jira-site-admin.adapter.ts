import api, { route } from '@forge/api';
import { UpstreamError } from '../../shared/domain/errors';
import type { SiteAdminPort } from '../services/ports/site-admin.port';

interface MyPermissions {
  permissions?: Record<string, { havePermission?: boolean } | undefined>;
}

/** Adapter: asks Jira whether the caller holds the global "Administer Jira" permission. [VERIFY scope and route live] */
export class JiraSiteAdminAdapter implements SiteAdminPort {
  async isSiteAdmin(): Promise<boolean> {
    const response = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
    if (!response.ok) throw new UpstreamError('Jira permission check failed', response.status);
    const body = (await response.json()) as MyPermissions;
    return body.permissions?.ADMINISTER?.havePermission === true;
  }
}

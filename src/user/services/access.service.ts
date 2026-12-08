import type { AccessPolicyService } from '../../access/services/access-policy.service';
import type { Access, AccessProvider, BridgeRole } from '../../shared/domain/access';
import type { ServiceDeskAccessPort } from './ports/service-desk-access.port';
import type { SiteAdminPort } from './ports/site-admin.port';

/**
 * Works out what the current caller may do. The role comes only from the Jira groups in the access policy: being a
 * Jira site admin does not make someone a Bridge admin, it only lets them manage the policy. Each capability is
 * looked up on its own and fails closed: if a lookup fails, that capability is not granted, but the others are not
 * affected. Nothing is cached, because the answer belongs to one caller and the instance serves many.
 */
export class AccessService implements AccessProvider {
  constructor(
    private readonly siteAdmin: SiteAdminPort,
    private readonly serviceDesks: ServiceDeskAccessPort,
    private readonly policy: Pick<AccessPolicyService, 'roleOfCaller'>,
  ) {}

  async getAccess(): Promise<Access> {
    const [role, isSiteAdmin, agentServiceDeskIds] = await Promise.all([
      this.getRole(),
      this.isSiteAdmin(),
      this.getAgentServiceDeskIds(),
    ]);
    return { role, isSiteAdmin, agentServiceDeskIds };
  }

  getRole(): Promise<BridgeRole> {
    return this.policy.roleOfCaller().catch((error: unknown): BridgeRole => {
      console.warn('Group lookup failed, not granting access through groups:', error);
      return 'NONE';
    });
  }

  isSiteAdmin(): Promise<boolean> {
    return this.siteAdmin.isSiteAdmin().catch((error: unknown) => {
      console.warn('Site admin check failed, not granting site admin:', error);
      return false;
    });
  }

  getAgentServiceDeskIds(): Promise<readonly string[]> {
    return this.serviceDesks
      .listAgentServiceDesks()
      .then((desks) => desks.map((desk) => desk.id))
      .catch((error: unknown): readonly string[] => {
        console.warn('Service desk lookup failed, not granting customer access:', error);
        return [];
      });
  }
}

import type { Access, AccessProvider } from '../../shared/domain/access';
import type { ServiceDeskAccessPort } from './ports/service-desk-access.port';
import type { SiteAdminPort } from './ports/site-admin.port';

/**
 * Works out what the current caller may do. Each capability fails closed on its own: if a lookup fails,
 * that capability is not granted, but the other one is not affected. Nothing is cached, because the answer
 * belongs to one caller and the instance serves many.
 */
export class AccessService implements AccessProvider {
  constructor(
    private readonly siteAdmin: SiteAdminPort,
    private readonly serviceDesks: ServiceDeskAccessPort,
  ) {}

  async getAccess(): Promise<Access> {
    const [isBridgeAdmin, desks] = await Promise.all([
      this.siteAdmin.isSiteAdmin().catch((error: unknown) => {
        console.warn('Site admin check failed, not granting admin:', error);
        return false;
      }),
      this.serviceDesks.listAgentServiceDesks().catch((error: unknown) => {
        console.warn('Service desk lookup failed, not granting customer access:', error);
        return [];
      }),
    ]);
    return { isBridgeAdmin, agentServiceDeskIds: desks.map((desk) => desk.id) };
  }
}

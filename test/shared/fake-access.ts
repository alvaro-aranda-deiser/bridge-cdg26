import type { Access, AccessProvider } from '../../src/shared/domain/access';

/** An access provider that answers from a fixed `Access` and remembers which capabilities were asked for. */
export function fakeAccess(access: Access): AccessProvider & { readonly asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    getAccess: async () => {
      asked.push('all');
      return access;
    },
    getRole: async () => {
      asked.push('role');
      return access.role;
    },
    isSiteAdmin: async () => {
      asked.push('siteAdmin');
      return access.isSiteAdmin;
    },
    getAgentServiceDeskIds: async () => {
      asked.push('desks');
      return access.agentServiceDeskIds;
    },
  };
}

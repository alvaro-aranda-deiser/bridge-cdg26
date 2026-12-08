import sql from '@forge/sql';
import type { AccessPolicy, Group } from '../services/domain/access-policy';
import type { AccessPolicyRepository } from '../services/ports/access.ports';

interface PolicyRow {
  admin_groups: string;
  user_groups: string;
  updated_by: string | null;
  updated_at: string | Date | null;
}

/** Adapter: the single access policy row in Forge SQL. */
export class SqlAccessPolicyRepository implements AccessPolicyRepository {
  async get(): Promise<AccessPolicy | undefined> {
    const result = await sql
      .prepare<PolicyRow>('SELECT admin_groups, user_groups, updated_by, updated_at FROM access_policy WHERE id = 1')
      .execute();
    const row = result.rows[0];
    if (!row) return undefined;
    return {
      adminGroups: parseGroups(row.admin_groups),
      userGroups: parseGroups(row.user_groups),
      ...(row.updated_by ? { updatedBy: row.updated_by } : {}),
      ...(row.updated_at ? { updatedAt: new Date(row.updated_at) } : {}),
    };
  }

  async saveIfAbsent(policy: AccessPolicy): Promise<void> {
    await sql
      .prepare(
        `INSERT IGNORE INTO access_policy (id, admin_groups, user_groups, updated_by, updated_at) VALUES (1, ?, ?, ?, ?)`,
      )
      .bindParams(
        JSON.stringify(policy.adminGroups),
        JSON.stringify(policy.userGroups),
        policy.updatedBy ?? null,
        policy.updatedAt ?? null,
      )
      .execute();
  }

  async save(policy: AccessPolicy): Promise<void> {
    await sql
      .prepare(
        `INSERT INTO access_policy (id, admin_groups, user_groups, updated_by, updated_at) VALUES (1, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE admin_groups = VALUES(admin_groups), user_groups = VALUES(user_groups),
           updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
      )
      .bindParams(
        JSON.stringify(policy.adminGroups),
        JSON.stringify(policy.userGroups),
        policy.updatedBy ?? null,
        policy.updatedAt ?? null,
      )
      .execute();
  }
}

/** A value that cannot be read grants nothing: it is treated as an empty list. */
function parseGroups(stored: string): Group[] {
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item: unknown) => {
      const { id, name } = (item ?? {}) as { id?: unknown; name?: unknown };
      return typeof id === 'string' && typeof name === 'string' ? [{ id, name }] : [];
    });
  } catch {
    return [];
  }
}

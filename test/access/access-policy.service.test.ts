import { beforeEach, describe, expect, it } from 'vitest';
import { AccessPolicyService } from '../../src/access/services/access-policy.service';
import { MAX_GROUPS_PER_LIST, pickDefaultGroups, roleFor } from '../../src/access/services/domain/access-policy';
import { ValidationError } from '../../src/shared/domain/errors';
import { FakeGroupDirectory, InMemoryAccessPolicyRepository } from './fakes';

const ADMINS = { id: 'g-admins', name: 'bridge-admins' };
const STAFF = { id: 'g-staff', name: 'staff' };
const OTHERS = { id: 'g-others', name: 'others' };
const NOW = new Date('2026-12-16T10:00:00Z');

function build(caller: string[]) {
  const repository = new InMemoryAccessPolicyRepository();
  const directory = new FakeGroupDirectory([ADMINS, STAFF, OTHERS], caller);
  return { repository, directory, service: new AccessPolicyService(repository, directory, () => NOW) };
}

describe('roleFor', () => {
  const policy = { adminGroups: [ADMINS], userGroups: [STAFF] };

  it('is admin for a member of an admin group, user for a member of a user group, none otherwise', () => {
    expect(roleFor(policy, ['g-admins'])).toBe('ADMIN');
    expect(roleFor(policy, ['g-staff'])).toBe('USER');
    expect(roleFor(policy, ['g-others'])).toBe('NONE');
    expect(roleFor(policy, [])).toBe('NONE');
  });

  it('lets admin win when someone is in both kinds of group', () => {
    expect(roleFor(policy, ['g-staff', 'g-admins'])).toBe('ADMIN');
  });
});

describe('AccessPolicyService', () => {
  let ctx: ReturnType<typeof build>;

  beforeEach(() => {
    ctx = build(['g-staff']);
  });

  it('starts empty: nobody has access through groups until an admin lists some', async () => {
    expect(await ctx.service.getPolicy()).toEqual({ adminGroups: [], userGroups: [] });
    expect(await ctx.service.roleOfCaller()).toBe('NONE');
    expect(ctx.directory.callerLookups).toBe(0);
  });

  it('saves the policy with who changed it and when', async () => {
    const saved = await ctx.service.setPolicy({ adminGroups: [ADMINS], userGroups: [STAFF] }, 'admin-1');

    expect(saved).toEqual({ adminGroups: [ADMINS], userGroups: [STAFF], updatedBy: 'admin-1', updatedAt: NOW });
    expect(await ctx.service.getPolicy()).toEqual(saved);
  });

  it('gives the caller the role their groups earn', async () => {
    await ctx.service.setPolicy({ adminGroups: [ADMINS], userGroups: [STAFF] }, 'admin-1');

    expect(await ctx.service.roleOfCaller()).toBe('USER');
    expect(await build(['g-admins']).service.roleOfCaller()).toBe('NONE');
  });

  it('trims names and drops repeated groups', async () => {
    const saved = await ctx.service.setPolicy(
      { adminGroups: [{ id: ' g-admins ', name: ' bridge-admins ' }, ADMINS], userGroups: [] },
      'admin-1',
    );

    expect(saved.adminGroups).toEqual([ADMINS]);
  });

  it('rejects a group without id or name, and too many groups', async () => {
    await expect(ctx.service.setPolicy({ adminGroups: [{ id: '', name: 'x' }], userGroups: [] }, 'a')).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(ctx.service.setPolicy({ adminGroups: [], userGroups: [{ id: 'x', name: ' ' }] }, 'a')).rejects.toBeInstanceOf(
      ValidationError,
    );
    const many = Array.from({ length: MAX_GROUPS_PER_LIST + 1 }, (_, i) => ({ id: `g${i}`, name: `n${i}` }));
    await expect(ctx.service.setPolicy({ adminGroups: many, userGroups: [] }, 'a')).rejects.toBeInstanceOf(ValidationError);
    expect(ctx.repository.stored).toBeUndefined();
  });

  it('searches groups by name, and an empty search finds nothing', async () => {
    expect(await ctx.service.searchGroups(' STA ')).toEqual([STAFF]);
    expect(await ctx.service.searchGroups('  ')).toEqual([]);
  });
});

const SITE_ADMINS = { id: 'g-ja', name: 'jira-admins-acme' };
const SITE_USERS = { id: 'g-ju', name: 'jira-users-acme' };
const SOFTWARE = { id: 'g-js', name: 'jira-software-users-acme' };

describe('pickDefaultGroups', () => {
  it('picks the Jira administrators group and the group with all Jira users', () => {
    expect(pickDefaultGroups([SOFTWARE, SITE_USERS, STAFF, SITE_ADMINS])).toEqual({
      adminGroups: [SITE_ADMINS],
      userGroups: [SITE_USERS],
    });
  });

  it('knows the older names of the administrators group, in any case', () => {
    expect(pickDefaultGroups([{ id: 'x', name: 'Jira-Administrators' }]).adminGroups).toEqual([
      { id: 'x', name: 'Jira-Administrators' },
    ]);
    expect(pickDefaultGroups([{ id: 'y', name: 'administrators' }]).adminGroups).toHaveLength(1);
  });

  describe('with the name of the site', () => {
    const OTHER_ADMINS = { id: 'g-oa', name: 'jira-admins-se-enterprise-demo' };
    const OTHER_USERS = { id: 'g-ou', name: 'jira-users-se-enterprise-demo' };

    it('ignores the groups of other sites, whatever the order', () => {
      expect(pickDefaultGroups([OTHER_ADMINS, OTHER_USERS, SITE_USERS, SITE_ADMINS], 'acme')).toEqual({
        adminGroups: [SITE_ADMINS],
        userGroups: [SITE_USERS],
      });
      expect(pickDefaultGroups([SITE_ADMINS, SITE_USERS, OTHER_ADMINS, OTHER_USERS], 'acme')).toEqual({
        adminGroups: [SITE_ADMINS],
        userGroups: [SITE_USERS],
      });
    });

    it('picks nothing when the only candidates belong to other sites', () => {
      expect(pickDefaultGroups([OTHER_ADMINS, OTHER_USERS], 'acme')).toEqual({ adminGroups: [], userGroups: [] });
    });

    it('still takes the older group names, which carry no site name, and prefers the site own group', () => {
      const legacy = { id: 'x', name: 'administrators' };
      expect(pickDefaultGroups([legacy], 'acme').adminGroups).toEqual([legacy]);
      expect(pickDefaultGroups([legacy, SITE_ADMINS], 'acme').adminGroups).toEqual([SITE_ADMINS]);
    });

    it('is not case sensitive about the site name', () => {
      expect(pickDefaultGroups([SITE_ADMINS], 'ACME').adminGroups).toEqual([SITE_ADMINS]);
    });
  });

  it('picks nothing when no group looks like them', () => {
    expect(pickDefaultGroups([STAFF, OTHERS, SOFTWARE])).toEqual({ adminGroups: [], userGroups: [] });
  });

  describe('with the group of the organization administrators', () => {
    const ORG_ADMINS = { id: 'g-oa', name: 'org-admins' };

    it('adds it to the admin groups, after the one of the site', () => {
      expect(pickDefaultGroups([ORG_ADMINS, SITE_USERS, SITE_ADMINS], 'acme')).toEqual({
        adminGroups: [SITE_ADMINS, ORG_ADMINS],
        userGroups: [SITE_USERS],
      });
    });

    it('is enough on its own when the site has no Jira administrators group', () => {
      expect(pickDefaultGroups([ORG_ADMINS, STAFF], 'acme').adminGroups).toEqual([ORG_ADMINS]);
      expect(pickDefaultGroups([ORG_ADMINS, STAFF]).adminGroups).toEqual([ORG_ADMINS]);
    });

    it('is not case sensitive, and never matches a group that only starts like it', () => {
      const upper = { id: 'u', name: 'Org-Admins' };
      expect(pickDefaultGroups([upper]).adminGroups).toEqual([upper]);
      expect(pickDefaultGroups([{ id: 'x', name: 'org-admins-sales' }]).adminGroups).toEqual([]);
    });

    it('is never a user group', () => {
      expect(pickDefaultGroups([ORG_ADMINS]).userGroups).toEqual([]);
    });
  });
});

describe('default groups', () => {
  it('seeds the policy the first time with the Jira groups it finds, with no author', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const service = new AccessPolicyService(
      repository,
      new FakeGroupDirectory([SITE_ADMINS, SITE_USERS, STAFF], ['g-ju']),
      () => NOW,
    );

    const policy = await service.getPolicy();

    expect(policy).toEqual({ adminGroups: [SITE_ADMINS], userGroups: [SITE_USERS] });
    expect(repository.stored).toEqual(policy);
    expect(await service.roleOfCaller()).toBe('USER');
  });

  it('seeds with the groups of this site when the directory also lists the groups of others', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const directory = new FakeGroupDirectory([
      { id: 'o1', name: 'jira-admins-other' },
      { id: 'o2', name: 'jira-users-other' },
      SITE_ADMINS,
      SITE_USERS,
    ]);
    directory.site = 'acme';
    const service = new AccessPolicyService(repository, directory, () => NOW);

    expect(await service.getPolicy()).toEqual({ adminGroups: [SITE_ADMINS], userGroups: [SITE_USERS] });
  });

  it('seeds the organization administrators as Bridge admins too, so they see Settings', async () => {
    const orgAdmins = { id: 'g-oa', name: 'org-admins' };
    const repository = new InMemoryAccessPolicyRepository();
    const service = new AccessPolicyService(
      repository,
      new FakeGroupDirectory([SITE_ADMINS, SITE_USERS, orgAdmins], ['g-oa', 'g-ju']),
      () => NOW,
    );

    expect(await service.getPolicy()).toEqual({ adminGroups: [SITE_ADMINS, orgAdmins], userGroups: [SITE_USERS] });
    expect(await service.roleOfCaller()).toBe('ADMIN');
  });

  it('never seeds again once an admin saved a policy, even an empty one', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const service = new AccessPolicyService(repository, new FakeGroupDirectory([SITE_ADMINS, SITE_USERS]), () => NOW);
    await service.setPolicy({ adminGroups: [], userGroups: [] }, 'admin-1');

    expect(await service.getPolicy()).toMatchObject({ adminGroups: [], userGroups: [] });
    expect(await service.roleOfCaller()).toBe('NONE');
  });

  it('does not overwrite a policy an admin saved while it was seeding', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const saved = { adminGroups: [STAFF], userGroups: [], updatedBy: 'admin-1', updatedAt: NOW };
    repository.duringSeeding = () => {
      repository.stored = saved;
    };
    const service = new AccessPolicyService(repository, new FakeGroupDirectory([SITE_ADMINS, SITE_USERS]), () => NOW);

    expect(await service.getPolicy()).toEqual(saved);
    expect(repository.stored).toEqual(saved);
  });

  it('stores nothing when it finds no default group, so it tries again later', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const service = new AccessPolicyService(repository, new FakeGroupDirectory([STAFF]), () => NOW);

    expect(await service.getPolicy()).toEqual({ adminGroups: [], userGroups: [] });
    expect(repository.stored).toBeUndefined();
  });

  it('falls back to an empty policy, without storing it, when the lookup fails', async () => {
    const repository = new InMemoryAccessPolicyRepository();
    const directory = new FakeGroupDirectory([SITE_ADMINS]);
    directory.discoveryFails = true;
    const service = new AccessPolicyService(repository, directory, () => NOW);

    expect(await service.getPolicy()).toEqual({ adminGroups: [], userGroups: [] });
    expect(repository.stored).toBeUndefined();
  });
});

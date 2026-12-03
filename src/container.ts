import { JiraPersonDirectoryAdapter } from './profile/infrastructure/jira-person-directory.adapter';
import { SqlProfileRepository } from './profile/infrastructure/sql-profile.repository';
import { ProfileService } from './profile/services/profile.service';
import { JiraCurrentUserAdapter } from './user/infrastructure/jira-current-user.adapter';
import { WhoAmIService } from './user/services/who-am-i.service';

/** Composition root: the only place where adapters are bound to ports. */
export function buildContainer() {
  const currentUser = new JiraCurrentUserAdapter();
  return {
    whoAmI: new WhoAmIService(currentUser),
    profile: new ProfileService(new SqlProfileRepository(), new JiraPersonDirectoryAdapter(), () => new Date()),
  };
}

export type Container = ReturnType<typeof buildContainer>;

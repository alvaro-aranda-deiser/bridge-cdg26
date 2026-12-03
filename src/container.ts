import { JiraCurrentUserAdapter } from './user/infrastructure/jira-current-user.adapter';
import { WhoAmIService } from './user/services/who-am-i.service';

/** Composition root: the only place where adapters are bound to ports. */
export function buildContainer() {
  const currentUser = new JiraCurrentUserAdapter();
  return {
    whoAmI: new WhoAmIService(currentUser),
  };
}

export type Container = ReturnType<typeof buildContainer>;

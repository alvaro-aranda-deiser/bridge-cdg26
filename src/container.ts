import { CoachingService } from './coaching/services/coaching.service';
import { JsmCustomerDirectoryAdapter } from './customer/infrastructure/jsm-customer-directory.adapter';
import { JiraPersonDirectoryAdapter } from './profile/infrastructure/jira-person-directory.adapter';
import { SqlProfileRepository } from './profile/infrastructure/sql-profile.repository';
import { JiraReceiverNamesAdapter } from './progress/infrastructure/jira-receiver-names.adapter';
import { SqlConsultationRepository } from './progress/infrastructure/sql-consultation.repository';
import { ProgressService } from './progress/services/progress.service';
import { ProfileService } from './profile/services/profile.service';
import { SqlSettingsRepository } from './settings/infrastructure/sql-settings.repository';
import { StaticSourceAvailabilityAdapter } from './settings/infrastructure/static-source-availability.adapter';
import { SettingsService } from './settings/services/settings.service';
import { JiraCurrentUserAdapter } from './user/infrastructure/jira-current-user.adapter';
import { JiraSiteAdminAdapter } from './user/infrastructure/jira-site-admin.adapter';
import { JsmServiceDeskAccessAdapter } from './user/infrastructure/jsm-service-desk-access.adapter';
import { AccessService } from './user/services/access.service';
import { WhoAmIService } from './user/services/who-am-i.service';

/** Composition root: the only place where adapters are bound to ports. */
export function buildContainer() {
  const currentUser = new JiraCurrentUserAdapter();
  const serviceDesks = new JsmServiceDeskAccessAdapter();
  const profiles = new SqlProfileRepository();
  const now = () => new Date();

  const profile = new ProfileService(profiles, new JiraPersonDirectoryAdapter(), now);
  return {
    whoAmI: new WhoAmIService(currentUser),
    access: new AccessService(new JiraSiteAdminAdapter(), serviceDesks),
    profile,
    /** Same profile logic, but over JSM customers limited to the desks where the caller is an agent. */
    customerProfile: new ProfileService(profiles, new JsmCustomerDirectoryAdapter(serviceDesks), now, 'customer'),
    coaching: new CoachingService(profile),
    progress: new ProgressService(new SqlConsultationRepository(), new JiraReceiverNamesAdapter(), now),
    settings: new SettingsService(new SqlSettingsRepository(), new StaticSourceAvailabilityAdapter(), now),
  };
}

export type Container = ReturnType<typeof buildContainer>;

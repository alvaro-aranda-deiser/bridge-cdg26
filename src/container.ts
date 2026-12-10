import { randomUUID } from 'node:crypto';
import { JiraGroupDirectoryAdapter } from './access/infrastructure/jira-group-directory.adapter';
import { SqlAccessPolicyRepository } from './access/infrastructure/sql-access-policy.repository';
import { AccessPolicyService } from './access/services/access-policy.service';
import { ForgeAnalysisQueue } from './analysis/infrastructure/forge-analysis-queue.adapter';
import { ForgeLlmTraitAnalyzer } from './analysis/infrastructure/forge-llm-trait-analyzer';
import { GraphConfluencePagesSource } from './analysis/infrastructure/graph-confluence-pages.source';
import { GraphJiraCommentsSource } from './analysis/infrastructure/graph-jira-comments.source';
import { GraphLoomTranscriptsSource } from './analysis/infrastructure/graph-loom-transcripts.source';
import { JsmServiceProjectsAdapter } from './analysis/infrastructure/jsm-service-projects.adapter';
import { JiraSubjectDirectoryAdapter } from './analysis/infrastructure/jira-subject-directory.adapter';
import { SqlAnalysisStateRepository, SqlRunLease } from './analysis/infrastructure/sql-analysis-state.repository';
import { AnalysisService } from './analysis/services/analysis.service';
import { CoachingService } from './coaching/services/coaching.service';
import { JsmCustomerDirectoryAdapter } from './customer/infrastructure/jsm-customer-directory.adapter';
import { JiraPersonDirectoryAdapter } from './profile/infrastructure/jira-person-directory.adapter';
import { SqlProfileRepository } from './profile/infrastructure/sql-profile.repository';
import { JiraReceiverNamesAdapter } from './progress/infrastructure/jira-receiver-names.adapter';
import { SqlConsultationRepository } from './progress/infrastructure/sql-consultation.repository';
import { ProgressService } from './progress/services/progress.service';
import { ProfileService } from './profile/services/profile.service';
import { SqlSettingsRepository } from './settings/infrastructure/sql-settings.repository';
import { SOURCE_IDS } from './settings/services/domain/source';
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
  const now = () => new Date();

  const analysisState = new SqlAnalysisStateRepository();
  const profile = new ProfileService(
    new SqlProfileRepository('user'),
    new JiraPersonDirectoryAdapter(),
    now,
    'user',
    analysisState,
  );
  const serviceProjects = new JsmServiceProjectsAdapter(now);
  const settings = new SettingsService(new SqlSettingsRepository(), now);
  const accessPolicy = new AccessPolicyService(new SqlAccessPolicyRepository(), new JiraGroupDirectoryAdapter(), now);
  return {
    whoAmI: new WhoAmIService(currentUser),
    accessPolicy,
    access: new AccessService(new JiraSiteAdminAdapter(), serviceDesks, accessPolicy),
    profile,
    /** Same profile logic, but over JSM customers limited to the desks where the caller is an agent. */
    customerProfile: new ProfileService(
      new SqlProfileRepository('customer'),
      new JsmCustomerDirectoryAdapter(serviceDesks),
      now,
      'customer',
    ),
    coaching: new CoachingService(profile),
    progress: new ProgressService(new SqlConsultationRepository(), new JiraReceiverNamesAdapter(), now),
    settings,
    analysis: new AnalysisService({
      settings,
      profiles: profile,
      directory: new JiraSubjectDirectoryAdapter(),
      sources: [
        new GraphJiraCommentsSource(SOURCE_IDS.jiraComments, 'standard', serviceProjects, now),
        new GraphJiraCommentsSource(SOURCE_IDS.jsmComments, 'service', serviceProjects, now),
        new GraphConfluencePagesSource(now),
        new GraphLoomTranscriptsSource(now),
      ],
      analyzer: new ForgeLlmTraitAnalyzer(),
      state: analysisState,
      lease: new SqlRunLease(now),
      queue: new ForgeAnalysisQueue(),
      now,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      newRunId: randomUUID,
    }),
  };
}

export type Container = ReturnType<typeof buildContainer>;

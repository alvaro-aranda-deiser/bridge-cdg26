import Resolver from '@forge/resolver';
import { registerAccessPolicyResolvers } from './access/controllers/access-policy.resolver';
import { registerAnalysisResolvers } from './analysis/controllers/analysis.resolver';
import { createAnalysisConsumer, createAnalysisScheduler } from './analysis/controllers/analysis.jobs';
import { createAdviceAction } from './coaching/controllers/advice-action';
import { buildContainer } from './container';
import { registerProfileResolvers } from './profile/controllers/profile.resolver';
import { requireUser } from './shared/controllers/guards/require-user';
import { requireBridgeUser, requireJsmAgent, requireSelfOrBridgeAdmin } from './shared/controllers/guards/access-guards';
import { createLogConsultationAction } from './progress/controllers/log-consultation-action';
import { registerProgressResolvers } from './progress/controllers/progress.resolver';
import { registerSettingsResolvers } from './settings/controllers/settings.resolver';
import { registerAccessResolver } from './user/controllers/access.resolver';
import { registerWhoAmIResolver } from './user/controllers/who-am-i.resolver';

const container = buildContainer();
const resolver = new Resolver();

registerWhoAmIResolver(resolver, container.whoAmI);
registerAccessResolver(resolver, container.access);
registerSettingsResolvers(resolver, container.settings, container.access);
registerProgressResolvers(resolver, container.progress, container.access);
registerAccessPolicyResolvers(resolver, container.accessPolicy, container.access);
registerAnalysisResolvers(resolver, container.analysis, container.access);
registerProfileResolvers(resolver, container.profile, {
  authorize: async (context) => {
    const accountId = requireUser(context);
    await requireBridgeUser(container.access);
    return accountId;
  },
  // Admins change anyone; ordinary Bridge users only themself.
  authorizeEdit: (actorAccountId, targetAccountId) =>
    requireSelfOrBridgeAdmin(container.access, actorAccountId, targetAccountId),
});
registerProfileResolvers(resolver, container.customerProfile, {
  names: {
    listPeople: 'listCustomers',
    getProfile: 'getCustomer',
    setTraits: 'setCustomerTraits',
    setMode: 'setCustomerMode',
    getAssessment: 'getCustomerAssessment',
    scoreAssessment: 'scoreCustomerAssessment',
  },
  authorize: async (context) => {
    const accountId = requireUser(context);
    await requireBridgeUser(container.access);
    await requireJsmAgent(container.access);
    return accountId;
  },
});

/** Entry point referenced by `function: resolver` in manifest.yml. */
export const handler = resolver.getDefinitions();

/** Rovo action `get-communication-advice` (see manifest.yml). */
export const getCommunicationAdvice = createAdviceAction(container.coaching, () => requireBridgeUser(container.access));

/** Rovo action `log-consultation` (see manifest.yml): counters about a reviewed message, never its text. */
export const logConsultation = createLogConsultationAction(container.progress, () => requireBridgeUser(container.access));

/** Schema migration entry points (trigger and queue consumer in manifest.yml). */
export { enqueueMigration, runMigration } from './migrations';

/** Queue consumer `analysis-queue` (see manifest.yml): reads texts and updates profiles, up to 15 minutes per run. */
export const analysisConsumer = createAnalysisConsumer(container.analysis);

/** Scheduled trigger: only enqueues a run, so the work happens in the consumer. */
export const analysisScheduler = createAnalysisScheduler(container.analysis);

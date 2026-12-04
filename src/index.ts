import Resolver from '@forge/resolver';
import { createAdviceAction } from './coaching/controllers/advice-action';
import { buildContainer } from './container';
import { registerProfileResolvers } from './profile/controllers/profile.resolver';
import { requireUser } from './shared/controllers/guards/require-user';
import { requireJsmAgent } from './shared/controllers/guards/access-guards';
import { registerSettingsResolvers } from './settings/controllers/settings.resolver';
import { registerAccessResolver } from './user/controllers/access.resolver';
import { registerWhoAmIResolver } from './user/controllers/who-am-i.resolver';

const container = buildContainer();
const resolver = new Resolver();

registerWhoAmIResolver(resolver, container.whoAmI);
registerAccessResolver(resolver, container.access);
registerSettingsResolvers(resolver, container.settings, container.access);
registerProfileResolvers(resolver, container.profile);
registerProfileResolvers(resolver, container.customerProfile, {
  names: {
    listPeople: 'listCustomers',
    getProfile: 'getCustomer',
    setTrait: 'setCustomerTrait',
    applyPreset: 'applyCustomerPreset',
  },
  authorize: async (context) => {
    const accountId = requireUser(context);
    await requireJsmAgent(container.access);
    return accountId;
  },
});

/** Entry point referenced by `function: resolver` in manifest.yml. */
export const handler = resolver.getDefinitions();

/** Rovo action `get-communication-advice` (see manifest.yml). */
export const getCommunicationAdvice = createAdviceAction(container.coaching);

/** Schema migration entry points (trigger and queue consumer in manifest.yml). */
export { enqueueMigration, runMigration } from './migrations';

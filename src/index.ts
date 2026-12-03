import Resolver from '@forge/resolver';
import { createAdviceAction } from './coaching/controllers/advice-action';
import { buildContainer } from './container';
import { registerProfileResolvers } from './profile/controllers/profile.resolver';
import { registerWhoAmIResolver } from './user/controllers/who-am-i.resolver';

const container = buildContainer();
const resolver = new Resolver();

registerWhoAmIResolver(resolver, container.whoAmI);
registerProfileResolvers(resolver, container.profile);

/** Entry point referenced by `function: resolver` in manifest.yml. */
export const handler = resolver.getDefinitions();

/** Rovo action `get-communication-advice` (see manifest.yml). */
export const getCommunicationAdvice = createAdviceAction(container.coaching);

/** Schema migration entry points (trigger and queue consumer in manifest.yml). */
export { enqueueMigration, runMigration } from './migrations';

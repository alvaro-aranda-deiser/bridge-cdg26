import Resolver from '@forge/resolver';
import { buildContainer } from './container';
import { registerProfileResolvers } from './profile/controllers/profile.resolver';
import { registerWhoAmIResolver } from './user/controllers/who-am-i.resolver';

const container = buildContainer();
const resolver = new Resolver();

registerWhoAmIResolver(resolver, container.whoAmI);
registerProfileResolvers(resolver, container.profile);

/** Entry point referenced by `function: resolver` in manifest.yml. */
export const handler = resolver.getDefinitions();

/** Schema migration entry points (trigger and queue consumer in manifest.yml). */
export { enqueueMigration, runMigration } from './migrations';

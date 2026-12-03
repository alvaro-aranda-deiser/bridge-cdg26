import Resolver from '@forge/resolver';
import { buildContainer } from './container';
import { registerWhoAmIResolver } from './controllers/resolvers/who-am-i.resolver';

const container = buildContainer();
const resolver = new Resolver();

registerWhoAmIResolver(resolver, container.whoAmI);

/** Entry point referenced by `function: resolver` in manifest.yml. */
export const handler = resolver.getDefinitions();

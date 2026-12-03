import type Resolver from '@forge/resolver';
import type { WhoAmIResponse } from '@contracts/user/who-am-i';
import type { WhoAmIService } from '../services/who-am-i.service';
import { requireUser } from '../../shared/controllers/guards/require-user';

/** Inbound adapter: exposes the `whoAmI` function to the Custom UI. */
export function registerWhoAmIResolver(resolver: Resolver, service: WhoAmIService): void {
  resolver.define('whoAmI', async (request): Promise<WhoAmIResponse> => {
    requireUser(request.context);
    const user = await service.whoAmI();
    return { accountId: user.accountId, displayName: user.displayName };
  });
}

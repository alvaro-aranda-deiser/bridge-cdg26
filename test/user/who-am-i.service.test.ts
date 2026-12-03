import { describe, expect, it } from 'vitest';
import type { CurrentUserPort } from '../../src/user/services/ports/current-user.port';
import { WhoAmIService } from '../../src/user/services/who-am-i.service';

describe('WhoAmIService', () => {
  it('returns the user provided by the port', async () => {
    const port: CurrentUserPort = {
      getCurrentUser: async () => ({ accountId: 'abc', displayName: 'Marta Ruiz' }),
    };

    const result = await new WhoAmIService(port).whoAmI();

    expect(result).toEqual({ accountId: 'abc', displayName: 'Marta Ruiz' });
  });
});

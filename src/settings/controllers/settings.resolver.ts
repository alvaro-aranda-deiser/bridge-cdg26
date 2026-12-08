import type { SettingsDto } from '@contracts/settings/settings';
import type Resolver from '@forge/resolver';
import { requireBridgeAdmin, requireBridgeUser } from '../../shared/controllers/guards/access-guards';
import { requireUser } from '../../shared/controllers/guards/require-user';
import type { AccessProvider } from '../../shared/domain/access';
import type { SettingsService } from '../services/settings.service';
import { parseSetAiTuning, parseSetSourceEnabled, toSettingsDto } from './dto';

/**
 * Inbound adapter. Any Bridge user may read the settings (the header shows whether AI analysis is on);
 * only Bridge admins may change them, checked here in the backend whatever the UI shows.
 */
export function registerSettingsResolvers(resolver: Resolver, service: SettingsService, access: AccessProvider): void {
  resolver.define('getSettings', async (request): Promise<SettingsDto> => {
    requireUser(request.context);
    await requireBridgeUser(access);
    return toSettingsDto(await service.getSettings());
  });

  resolver.define('setAiTuning', async (request): Promise<SettingsDto> => {
    const accountId = requireUser(request.context);
    await requireBridgeAdmin(access);
    const { enabled } = parseSetAiTuning(request.payload);
    return toSettingsDto(await service.setAiTuning(enabled, accountId));
  });

  resolver.define('setSourceEnabled', async (request): Promise<SettingsDto> => {
    requireUser(request.context);
    await requireBridgeAdmin(access);
    const { sourceId, enabled } = parseSetSourceEnabled(request.payload);
    return toSettingsDto(await service.setSourceEnabled(sourceId, enabled));
  });
}

import type { SetAiTuningRequest, SettingsDto } from '@contracts/settings/settings';
import { ValidationError } from '../../shared/domain/errors';
import type { SettingsView } from '../services/settings.service';

export function parseSetAiTuning(payload: unknown): SetAiTuningRequest {
  const enabled = (payload as { enabled?: unknown } | undefined)?.enabled;
  if (typeof enabled !== 'boolean') throw new ValidationError('enabled must be true or false');
  return { enabled };
}

export function toSettingsDto(view: SettingsView): SettingsDto {
  return {
    aiTuningEnabled: view.aiTuningEnabled,
    ...(view.updatedBy ? { updatedBy: view.updatedBy } : {}),
    ...(view.updatedAt ? { updatedAt: view.updatedAt.toISOString() } : {}),
    sources: view.sources.map((source) => ({ ...source })),
  };
}

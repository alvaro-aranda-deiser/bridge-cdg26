import type { SettingsDto } from '@contracts/settings/settings';
import { invoke } from '@forge/bridge';

/** Typed wrappers over the settings resolvers. Only Bridge admins can change anything; the backend enforces it. */
export function getSettings(): Promise<SettingsDto> {
  return invoke<SettingsDto>('getSettings') as Promise<SettingsDto>;
}

export function setAiTuning(enabled: boolean): Promise<SettingsDto> {
  return invoke<SettingsDto>('setAiTuning', { enabled }) as Promise<SettingsDto>;
}

export function setSourceEnabled(sourceId: string, enabled: boolean): Promise<SettingsDto> {
  return invoke<SettingsDto>('setSourceEnabled', { sourceId, enabled }) as Promise<SettingsDto>;
}

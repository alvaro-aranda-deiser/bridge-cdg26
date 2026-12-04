import { describe, expect, it } from 'vitest';
import { SOURCE_CATALOG } from '../../src/settings/services/domain/source';
import { SettingsService } from '../../src/settings/services/settings.service';
import { FakeSourceAvailability, InMemorySettingsRepository } from './fakes';

const NOW = new Date('2026-12-10T10:00:00Z');

function build(connected: string[] = []) {
  const repository = new InMemorySettingsRepository();
  const service = new SettingsService(repository, new FakeSourceAvailability(connected), () => NOW);
  return { repository, service };
}

describe('SettingsService', () => {
  it('has AI tuning on by default, with nobody having changed it', async () => {
    const { service } = build();

    const settings = await service.getSettings();

    expect(settings.aiTuningEnabled).toBe(true);
    expect(settings.updatedBy).toBeUndefined();
  });

  it('turns AI tuning off and records who did it and when', async () => {
    const { service } = build();

    const settings = await service.setAiTuning(false, 'admin-1');

    expect(settings).toMatchObject({ aiTuningEnabled: false, updatedBy: 'admin-1', updatedAt: NOW });
    expect((await service.getSettings()).aiTuningEnabled).toBe(false);
  });

  it('can turn it back on', async () => {
    const { service } = build();
    await service.setAiTuning(false, 'admin-1');

    expect((await service.setAiTuning(true, 'admin-2')).aiTuningEnabled).toBe(true);
  });

  it('lists every known source with its connection status', async () => {
    const { service } = build([SOURCE_CATALOG[0]!.id]);

    const { sources } = await service.getSettings();

    expect(sources.map((source) => source.id)).toEqual(SOURCE_CATALOG.map((source) => source.id));
    expect(sources[0]?.status).toBe('CONNECTED');
    expect(sources.slice(1).every((source) => source.status === 'NOT_CONNECTED')).toBe(true);
  });

  it('only reads written text: no source is voice, video or gestures', () => {
    for (const source of SOURCE_CATALOG) {
      expect(source.detail.toLowerCase()).not.toMatch(/voice recording|gesture|facial/);
    }
  });
});

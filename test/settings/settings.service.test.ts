import { describe, expect, it } from 'vitest';
import { SOURCE_CATALOG } from '../../src/settings/services/domain/source';
import { SettingsService } from '../../src/settings/services/settings.service';
import { ValidationError } from '../../src/shared/domain/errors';
import { InMemorySettingsRepository } from './fakes';

const NOW = new Date('2026-12-10T10:00:00Z');

function build() {
  const repository = new InMemorySettingsRepository();
  const service = new SettingsService(repository, () => NOW);
  return { repository, service };
}

describe('SettingsService', () => {
  it('has AI analysis on by default, with nobody having changed it', async () => {
    const { service } = build();

    const settings = await service.getSettings();

    expect(settings.aiTuningEnabled).toBe(true);
    expect(settings.updatedBy).toBeUndefined();
  });

  it('turns AI analysis off and records who did it and when', async () => {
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

  it('lists the four sources, with only Jira comments connected by default', async () => {
    const { service } = build();

    const { sources } = await service.getSettings();

    expect(sources.map((source) => [source.id, source.status])).toEqual([
      ['jira-comments', 'CONNECTED'],
      ['jsm-comments', 'NOT_CONNECTED'],
      ['confluence-pages', 'NOT_CONNECTED'],
      ['loom-transcripts', 'NOT_CONNECTED'],
    ]);
    expect(sources.map((source) => source.id)).toEqual(SOURCE_CATALOG.map((source) => source.id));
  });

  it('connects and disconnects a source, and the analysis sees it in the enabled list', async () => {
    const { service } = build();

    const connected = await service.setSourceEnabled('confluence-pages', true);

    expect(connected.enabledSources).toEqual(['jira-comments', 'confluence-pages']);
    expect(connected.sources.find((source) => source.id === 'confluence-pages')?.status).toBe('CONNECTED');

    const disconnected = await service.setSourceEnabled('jira-comments', false);

    expect(disconnected.enabledSources).toEqual(['confluence-pages']);
  });

  it('connecting the same source twice changes nothing', async () => {
    const { service } = build();

    await service.setSourceEnabled('jsm-comments', true);
    const again = await service.setSourceEnabled('jsm-comments', true);

    expect(again.enabledSources).toEqual(['jira-comments', 'jsm-comments']);
  });

  it('rejects a source that does not exist', async () => {
    const { service } = build();

    await expect(service.setSourceEnabled('slack', true)).rejects.toBeInstanceOf(ValidationError);
  });

  it('keeps who last changed AI analysis when a source is connected, and keeps the sources when AI analysis changes', async () => {
    const { service } = build();
    await service.setAiTuning(true, 'admin-1');
    await service.setSourceEnabled('jsm-comments', true);

    const afterSource = await service.getSettings();

    expect(afterSource.updatedBy).toBe('admin-1');

    const afterTuning = await service.setAiTuning(false, 'admin-2');

    expect(afterTuning.enabledSources).toEqual(['jira-comments', 'jsm-comments']);
  });

  it('only reads written text: no source is voice, video or gestures', () => {
    for (const source of SOURCE_CATALOG) {
      expect(source.detail.toLowerCase()).not.toMatch(/voice recording|gesture|facial/);
    }
  });
});

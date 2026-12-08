import { describe, expect, it } from 'vitest';
import type { AnalysisOptions, TextItem } from '../../src/analysis/services/domain/analysis';
import { AnalysisService } from '../../src/analysis/services/analysis.service';
import { emptyTraits } from '../../src/profile/services/domain/disc';
import { ProfileService } from '../../src/profile/services/profile.service';
import { SettingsService } from '../../src/settings/services/settings.service';
import { FakePersonDirectory, InMemoryProfileRepository } from '../profile/fakes';
import { InMemorySettingsRepository } from '../settings/fakes';
import {
  FakeAnalyzer,
  FakeDirectory,
  FakeLease,
  FakeQueue,
  FakeTextSource,
  InMemoryAnalysisState,
  text,
} from './fakes';

const START = new Date('2026-12-05T10:00:00Z').getTime();

interface SetupOptions {
  people?: string[];
  pages?: Record<string, TextItem[][]>;
  options?: Partial<AnalysisOptions>;
  /** Extra sources, each with its pages. They only run when connected in the settings. */
  extraSources?: Record<string, Record<string, TextItem[][]>>;
  /** Sources an admin connects on top of the default Jira comments. */
  connect?: string[];
  /** `false` turns AI analysis off; `'unset'` leaves the default settings, with no admin recorded. */
  aiTuning?: boolean | 'unset';
}

async function setup({
  people = ['ada', 'bob'],
  pages = {},
  options = {},
  aiTuning = true,
  extraSources = {},
  connect = [],
}: SetupOptions = {}) {
  let clock = START;
  const now = () => new Date(clock);
  const sleeps: number[] = [];
  const sleep = async (ms: number) => {
    sleeps.push(ms);
    clock += ms;
  };

  const settings = new SettingsService(new InMemorySettingsRepository(), now);
  if (aiTuning !== 'unset') await settings.setAiTuning(aiTuning, 'admin');

  const profileRepository = new InMemoryProfileRepository();
  const profiles = new ProfileService(
    profileRepository,
    new FakePersonDirectory(people.map((id) => ({ accountId: id, displayName: id }))),
    now,
  );
  const source = new FakeTextSource('jira-comments', pages);
  const others = Object.entries(extraSources).map(([id, sourcePages]) => new FakeTextSource(id, sourcePages));
  for (const id of connect) await settings.setSourceEnabled(id, true);
  const analyzer = new FakeAnalyzer();
  const state = new InMemoryAnalysisState();
  const lease = new FakeLease();
  const queue = new FakeQueue();

  const service = new AnalysisService({
    settings,
    profiles,
    directory: new FakeDirectory(people),
    sources: [source, ...others],
    analyzer,
    state,
    lease,
    queue,
    now,
    sleep,
    newRunId: () => 'run-1',
    options: { minCallIntervalMs: 0, ...options },
  });

  return {
    service,
    settings,
    source,
    others,
    analyzer,
    state,
    lease,
    queue,
    profiles,
    profileRepository,
    sleeps,
    advance: (ms: number) => {
      clock += ms;
    },
    clockNow: () => clock,
  };
}

describe('AnalysisService.run · when it may run', () => {
  it('does nothing while AI analysis is off', async () => {
    const { service, source, lease, state } = await setup({ aiTuning: false });

    const result = await service.run();

    expect(result.status).toBe('disabled');
    expect(source.requests).toHaveLength(0);
    expect(lease.heldBy).toBeUndefined();
    expect(state.runs).toHaveLength(0);
  });

  it('does nothing until an admin has switched AI analysis on, because there is nobody to act as', async () => {
    const { service, source } = await setup({ aiTuning: 'unset' });

    expect((await service.run()).status).toBe('no-identity');
    expect(source.requests).toHaveLength(0);
  });

  it('does not start while another run holds the lock', async () => {
    const { service, source, lease } = await setup();
    lease.heldBy = 'someone-else';

    expect((await service.run()).status).toBe('already-running');
    expect(source.requests).toHaveLength(0);
    expect(lease.heldBy).toBe('someone-else');
  });

  it('asks for a run through the queue', async () => {
    const { service, queue } = await setup();

    await service.requestRun();

    expect(queue.enqueued).toBe(1);
  });

  it('makes the admin who asks for a run the fallback identity, when nobody is recorded yet', async () => {
    const { service, source } = await setup({ aiTuning: 'unset', people: ['ada'], pages: { ada: [[text('a1', 'ada')]] } });
    source.refuseIdentities.add('ada');

    await service.requestRun('admin-2');
    const result = await service.run();

    expect(result.status).toBe('completed');
    expect(source.contexts.map((context) => context.actingAs)).toEqual(['ada', 'admin-2']);
  });

  it('keeps the admin who enabled AI analysis when another admin asks for a run', async () => {
    const { service, source } = await setup({ people: ['ada'], pages: { ada: [[text('a1', 'ada')]] } });
    source.refuseIdentities.add('ada');

    await service.requestRun('admin-2');
    await service.run();

    expect(source.contexts.map((context) => context.actingAs)).toEqual(['ada', 'admin']);
  });

  it('does not turn AI analysis on by itself when it is off', async () => {
    const { service, queue } = await setup({ aiTuning: false });

    await service.requestRun('admin-2');

    expect((await service.run()).status).toBe('disabled');
    expect(queue.enqueued).toBe(1);
  });
});

describe('AnalysisService.run · reading and learning', () => {
  it('reads each person as themselves, learns their profile and frees the lock', async () => {
    const { service, source, analyzer, state, lease, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada'), text('a2', 'ada')]], bob: [[text('b1', 'bob')]] },
    });

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', subjects: 2, textsRead: 3, failures: 0 });
    expect(new Set(source.contexts.map((context) => context.actingAs))).toEqual(new Set(['ada', 'bob']));
    expect(analyzer.calls).toHaveLength(2);
    expect(profileRepository.profiles.get('ada')).toMatchObject({ textsRead: 2, mode: 'AUTOMATIC' });
    expect(profileRepository.profiles.get('ada')?.traits.direct).toBe(17);
    expect(profileRepository.profiles.get('bob')?.textsRead).toBe(1);
    expect(state.cursors.get('ada|jira-comments')).toEqual({
      subjectId: 'ada',
      sourceId: 'jira-comments',
      since: new Date(START),
    });
    expect(lease.heldBy).toBeUndefined();
    expect(state.runs).toHaveLength(1);
  });

  it('skips people whose profile is already STABLE', async () => {
    const { service, source, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    await profileRepository.save({
      subjectId: 'bob',
      kind: 'user',
      traits: profileRepository.profiles.get('bob')?.traits ?? ({} as never),
      mode: 'AUTOMATIC',
      textsRead: 40,
      updatedAt: new Date(START),
    });

    const result = await service.run();

    expect(result.subjects).toBe(1);
    expect(source.requests.map((request) => request.subjectId)).toEqual(['ada']);
  });

  it('does not read the texts of people in manual mode', async () => {
    const { service, source, analyzer, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    await profileRepository.save({
      subjectId: 'bob',
      kind: 'user',
      traits: { ...profileRepository.profiles.get('bob')?.traits } as never,
      mode: 'MANUAL',
      textsRead: 0,
      updatedAt: new Date(START),
    });

    const result = await service.run();

    expect(result.subjects).toBe(1);
    expect(source.requests.map((request) => request.subjectId)).toEqual(['ada']);
    expect(analyzer.calls).toHaveLength(1);
    expect(profileRepository.profiles.get('bob')?.textsRead).toBe(0);
  });

  it('keeps what was analysed while a profile is manual and does not analyse those texts twice after switching back', async () => {
    const { service, analyzer, profiles, profileRepository, advance } = await setup({
      pages: { ada: [[text('a1', 'ada'), text('a2', 'ada')]] },
      people: ['ada'],
    });
    await service.run();
    const analysed = profileRepository.profiles.get('ada');
    const actor = { type: 'user', accountId: 'admin' } as const;

    await profiles.setMode('ada', 'MANUAL', actor);
    advance(3_600_000);
    await service.run();
    expect(analyzer.calls).toHaveLength(1);

    await profiles.setMode('ada', 'AUTOMATIC', actor);
    advance(3_600_000);
    await service.run();

    expect(analyzer.calls).toHaveLength(1);
    expect(profileRepository.profiles.get('ada')).toMatchObject({ mode: 'AUTOMATIC', textsRead: 2 });
    expect(profileRepository.profiles.get('ada')?.traits).toEqual(analysed?.traits);
  });

  it('reads again the texts of a person with nothing counted that were processed before owners were kept', async () => {
    const { service, analyzer, state, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada'), text('a2', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    // Legacy rows: processed, with no owner recorded. Bob already has his text counted; Ada's were lost.
    state.processed.add('jira-comments|a1');
    state.processed.add('jira-comments|a2');
    state.processed.add('jira-comments|b1');
    await profileRepository.save({
      subjectId: 'bob',
      kind: 'user',
      traits: { ...emptyTraits(), direct: 5 },
      mode: 'AUTOMATIC',
      textsRead: 1,
      updatedAt: new Date(START),
    });

    await service.run();

    expect(profileRepository.profiles.get('ada')?.textsRead).toBe(2);
    expect(profileRepository.profiles.get('bob')?.textsRead).toBe(1);
    expect(analyzer.calls).toHaveLength(1);
    expect(state.processedBy.get('jira-comments|a1')).toBe('ada');
  });

  it('never counts the same text twice, and only asks for newer texts on the next walk', async () => {
    const { service, source, analyzer, profileRepository, advance } = await setup({
      pages: { ada: [[text('a1', 'ada')]] },
      people: ['ada'],
    });

    await service.run();
    advance(3_600_000);
    const second = await service.run();

    expect(second.textsRead).toBe(0);
    expect(analyzer.calls).toHaveLength(1);
    expect(profileRepository.profiles.get('ada')?.textsRead).toBe(1);
    expect(source.requests.at(-1)?.since).toEqual(new Date(START));
  });

  it('follows the pages of a source until it has no more', async () => {
    const { service, source, analyzer } = await setup({
      people: ['ada'],
      pages: { ada: [[text('a1', 'ada')], [text('a2', 'ada')]] },
    });

    const result = await service.run();

    expect(result.textsRead).toBe(2);
    expect(source.requests.map((request) => request.cursor)).toEqual([undefined, '1']);
    expect(analyzer.calls).toHaveLength(2);
  });

  it('ignores texts written by someone else', async () => {
    const { service, analyzer } = await setup({
      people: ['ada'],
      pages: { ada: [[text('x1', 'zed'), text('a1', 'ada')]] },
    });

    const result = await service.run();

    expect(result.textsRead).toBe(1);
    expect(analyzer.calls[0]).toHaveLength(1);
  });

  it('sends the analyzer batches, cuts long texts and drops blank ones without counting them', async () => {
    const { service, analyzer, state } = await setup({
      people: ['ada'],
      options: { batchSize: 2, maxTextChars: 10 },
      pages: {
        ada: [[text('a1', 'ada', 'x'.repeat(50)), text('a2', 'ada'), text('a3', 'ada'), text('a4', 'ada', '   '), text('a5', 'ada')]],
      },
    });

    const result = await service.run();

    expect(analyzer.calls.map((batch) => batch.length)).toEqual([2, 2]);
    expect(analyzer.calls[0]?.[0]).toHaveLength(10);
    expect(result.textsRead).toBe(4);
    expect(state.processed.has('jira-comments|a4')).toBe(true);
  });

  it('waits between analyzer calls to respect the rate limit', async () => {
    const { service, analyzer, clockNow } = await setup({
      people: ['ada'],
      options: { batchSize: 1, minCallIntervalMs: 650 },
      pages: { ada: [[text('a1', 'ada'), text('a2', 'ada')]] },
    });
    const callTimes: number[] = [];
    analyzer.onCall = () => callTimes.push(clockNow());

    await service.run();

    expect(callTimes).toHaveLength(2);
    expect((callTimes[1] ?? 0) - (callTimes[0] ?? 0)).toBeGreaterThanOrEqual(650);
  });
});

describe('AnalysisService.run · whose identity reads', () => {
  it('falls back to the admin for a person whose own identity is refused, and still learns from their texts', async () => {
    const { service, source, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    source.refuseIdentities.add('bob');

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', failures: 0, textsRead: 2 });
    expect(source.contexts.map((context) => context.actingAs).sort()).toEqual(['ada', 'admin', 'bob']);
    expect(profileRepository.profiles.get('bob')?.textsRead).toBe(1);
  });

  it('does not ask again with an identity that was refused, on the next pages of the same person', async () => {
    const { service, source } = await setup({
      people: ['bob'],
      pages: { bob: [[text('b1', 'bob')], [text('b2', 'bob')]] },
    });
    source.refuseIdentities.add('bob');

    await service.run();

    expect(source.contexts.map((context) => context.actingAs)).toEqual(['bob', 'admin', 'admin']);
  });

  it('counts a failure when neither the person nor the admin may read', async () => {
    const { service, source } = await setup({ people: ['bob'], pages: { bob: [[text('b1', 'bob')]] } });
    source.refuseIdentities.add('bob');
    source.refuseIdentities.add('admin');

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', failures: 1, textsRead: 0 });
  });

  it('counts a failure for the admin themself when their identity is refused, with no one to fall back to', async () => {
    const { service, source } = await setup({ people: ['admin'], pages: { admin: [[text('x1', 'admin')]] } });
    source.refuseIdentities.add('admin');

    const result = await service.run();

    expect(result.failures).toBe(1);
    expect(source.contexts).toHaveLength(1);
  });
});

describe('AnalysisService.run · sources and weights', () => {
  it('only reads the sources an admin has connected', async () => {
    const { service, source, others } = await setup({
      people: ['ada'],
      pages: { ada: [[text('a1', 'ada')]] },
      extraSources: { 'jsm-comments': { ada: [[text('j1', 'ada')]] }, 'confluence-pages': { ada: [[text('p1', 'ada')]] } },
    });

    const result = await service.run();

    expect(result.textsRead).toBe(1);
    expect(source.requests).toHaveLength(1);
    expect(others.every((other) => other.requests.length === 0)).toBe(true);
  });

  it('reads a source once it is connected, next to the default one', async () => {
    const { service, others } = await setup({
      people: ['ada'],
      pages: { ada: [[text('a1', 'ada')]] },
      extraSources: { 'jsm-comments': { ada: [[text('j1', 'ada')]] } },
      connect: ['jsm-comments'],
    });

    const result = await service.run();

    expect(result.textsRead).toBe(2);
    expect(others[0]?.requests).toHaveLength(1);
  });

  it('does nothing when no source is connected', async () => {
    const { service, settings, source } = await setup({ people: ['ada'], pages: { ada: [[text('a1', 'ada')]] } });
    await settings.setSourceEnabled('jira-comments', false);

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', textsRead: 0 });
    expect(source.requests).toHaveLength(0);
  });

  it('weighs each text: a page counts for a fraction of a comment, in the profile and in the run', async () => {
    const { service, profileRepository } = await setup({
      people: ['ada'],
      pages: { ada: [[text('c1', 'ada', 'a comment', 1), text('c2', 'ada', 'a page', 0.5), text('c3', 'ada', 'shared page', 0.25)]] },
    });

    const result = await service.run();

    expect(result.textsRead).toBe(1.75);
    expect(profileRepository.profiles.get('ada')?.textsRead).toBe(1.75);
  });
});

describe('AnalysisService.run · time budget', () => {
  it('saves its place when the budget is spent, and the next run continues from there', async () => {
    const { service, source, analyzer, state, advance } = await setup({
      people: ['ada'],
      options: { budgetMs: 1_000 },
      pages: { ada: [[text('a1', 'ada')], [text('a2', 'ada')], [text('a3', 'ada')]] },
    });
    analyzer.onCall = () => advance(600);

    const first = await service.run();

    expect(first).toMatchObject({ status: 'budget-exhausted', textsRead: 2 });
    expect(state.cursors.get('ada|jira-comments')?.cursor).toBe('2');

    const second = await service.run();

    expect(second).toMatchObject({ status: 'completed', textsRead: 1 });
    expect(source.requests.at(-1)?.cursor).toBe('2');
    expect(state.cursors.get('ada|jira-comments')?.cursor).toBeUndefined();
  });
});

describe('AnalysisService.run · failures', () => {
  it('keeps a batch for the next run when the analyzer fails, and carries on with the others', async () => {
    const { service, analyzer, state, profileRepository } = await setup({
      pages: { ada: [[text('a1', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    analyzer.failures = 1;

    const first = await service.run();

    expect(first).toMatchObject({ status: 'completed', failures: 1, textsRead: 1 });
    expect(state.processed.has('jira-comments|a1')).toBe(false);
    expect(profileRepository.profiles.has('ada')).toBe(false);

    const second = await service.run();

    expect(second.textsRead).toBe(1);
    expect(profileRepository.profiles.get('ada')?.textsRead).toBe(1);
  });

  it('learns from the texts the analyzer accepts and skips for good the one it refuses', async () => {
    const { service, analyzer, state, profileRepository } = await setup({
      people: ['ada'],
      pages: { ada: [[text('a1', 'ada', 'fine'), text('a2', 'ada', 'refused one'), text('a3', 'ada', 'also fine')]] },
    });
    analyzer.refuseContaining = ['refused'];

    const first = await service.run();

    expect(first).toMatchObject({ status: 'completed', failures: 0, textsRead: 2 });
    expect(profileRepository.profiles.get('ada')?.textsRead).toBe(2);
    expect(state.processed.has('jira-comments|a2')).toBe(true);

    analyzer.calls.length = 0;
    await service.run();

    expect(analyzer.calls).toEqual([]);
  });

  it('does not abort the run when several texts in a row are refused', async () => {
    const { service, analyzer } = await setup({
      people: ['ada', 'bob'],
      pages: {
        ada: [[text('a1', 'ada', 'refused 1'), text('a2', 'ada', 'refused 2')]],
        bob: [[text('b1', 'bob', 'refused 3'), text('b2', 'bob', 'fine')]],
      },
      options: { maxConsecutiveFailures: 2 },
    });
    analyzer.refuseContaining = ['refused'];

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', failures: 0, textsRead: 1 });
  });

  it('stops the run after too many analyzer failures in a row, and frees the lock', async () => {
    const { service, analyzer, lease } = await setup({
      people: ['a', 'b', 'c', 'd', 'e'],
      options: { maxConsecutiveFailures: 3 },
      pages: Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, [[text(`${id}1`, id)]]])),
    });
    analyzer.failures = 99;

    const result = await service.run();

    expect(result.status).toBe('aborted');
    expect(analyzer.calls).toHaveLength(3);
    expect(lease.heldBy).toBeUndefined();
  });

  it('does not let one failing source stop the other people', async () => {
    const { service, source } = await setup({
      pages: { ada: [[text('a1', 'ada')]], bob: [[text('b1', 'bob')]] },
    });
    source.failFor.add('ada');

    const result = await service.run();

    expect(result).toMatchObject({ status: 'completed', failures: 1, textsRead: 1 });
  });
});

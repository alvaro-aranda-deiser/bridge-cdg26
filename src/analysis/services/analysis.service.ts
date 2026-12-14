import type { ProfileService } from '../../profile/services/profile.service';
import type { SettingsService } from '../../settings/services/settings.service';
import {
  AnalysisRejectedError,
  IdentityRefusedError,
  type AnalysisOptions,
  DEFAULT_ANALYSIS_OPTIONS,
  type ReadRequest,
  type RunStatus,
  type RunSummary,
  type TextItem,
  type TextPage,
} from './domain/analysis';
import type {
  AnalysisQueuePort,
  AnalysisStateRepository,
  RunLeasePort,
  SubjectDirectoryPort,
  TextSourcePort,
  TraitAnalyzerPort,
} from './ports/analysis.ports';

export interface AnalysisDependencies {
  readonly settings: SettingsService;
  readonly profiles: ProfileService;
  readonly directory: SubjectDirectoryPort;
  readonly sources: readonly TextSourcePort[];
  readonly analyzer: TraitAnalyzerPort;
  readonly state: AnalysisStateRepository;
  readonly lease: RunLeasePort;
  readonly queue: AnalysisQueuePort;
  readonly now: () => Date;
  readonly sleep: (ms: number) => Promise<void>;
  readonly newRunId: () => string;
  readonly options?: Partial<AnalysisOptions>;
}

export interface RunResult {
  readonly status: RunStatus;
  readonly subjects: number;
  /** Texts analysed, one each. */
  readonly texts: number;
  readonly textsRead: number;
  readonly failures: number;
}

type Outcome = 'done' | 'budget' | 'failed' | 'stable' | 'aborted';

interface Progress {
  texts: number;
  textsRead: number;
  failures: number;
  consecutiveFailures: number;
  lastCallAt: number | undefined;
}

interface Run {
  /** Read as this person when their own identity is refused: the admin who enabled AI analysis. */
  readonly fallbackId: string;
  /** People whose own identity was refused during this run, so it is not asked again. */
  readonly refused: Set<string>;
  /**
   * People with nothing counted when the run began. Texts of theirs recorded as processed without an owner (from
   * before owners were kept) were never counted for them, so they are read again instead of being lost.
   */
  readonly uncounted: Set<string>;
  readonly startedAt: Date;
  readonly progress: Progress;
}

/**
 * Reads what people wrote, asks the analyzer how it shows in their style, and folds that into their profile.
 * It runs as a long job, so it keeps its place (cursors), never repeats work (processed ids), never overlaps
 * with itself (lease) and stops by itself before the platform would (time budget). The text is only ever
 * held in memory: what is kept is the profile, counters, and identifiers of what was read.
 */
export class AnalysisService {
  private readonly options: AnalysisOptions;

  constructor(private readonly deps: AnalysisDependencies) {
    this.options = { ...DEFAULT_ANALYSIS_OPTIONS, ...deps.options };
  }

  /**
   * Asks for a run to happen soon, in its own function with the full time limit. When an admin asks and nobody
   * has been recorded yet as the identity to read as, that admin becomes it.
   */
  async requestRun(actorAccountId?: string): Promise<void> {
    if (actorAccountId) {
      const settings = await this.deps.settings.getSettings();
      if (settings.aiTuningEnabled && !settings.updatedBy) {
        await this.deps.settings.setAiTuning(true, actorAccountId);
      }
    }
    await this.deps.queue.enqueue();
  }

  lastRun(): Promise<RunSummary | undefined> {
    return this.deps.state.lastRun();
  }

  async run(): Promise<RunResult> {
    const settings = await this.deps.settings.getSettings();
    if (!settings.aiTuningEnabled) return empty('disabled');
    // The Teamwork Graph needs a person behind it: the admin who switched AI analysis on.
    if (!settings.updatedBy) return empty('no-identity');

    const runId = this.deps.newRunId();
    if (!(await this.deps.lease.acquire(runId, this.options.leaseTtlMs))) return empty('already-running');
    try {
      return await this.execute(settings.enabledSources, {
        fallbackId: settings.updatedBy,
        refused: new Set(),
        uncounted: new Set(),
        startedAt: this.deps.now(),
        progress: { texts: 0, textsRead: 0, failures: 0, consecutiveFailures: 0, lastCallAt: undefined },
      });
    } finally {
      await this.deps.lease.release(runId);
    }
  }

  private async execute(enabledSources: readonly string[], run: Run): Promise<RunResult> {
    // Only sources an admin connected in the settings are read.
    const sources = this.deps.sources.filter((source) => enabledSources.includes(source.id));
    const ids = await this.deps.directory.listSubjectIds();
    const states = await this.deps.profiles.analysisStates(ids);
    for (const id of ids) if (states.get(id)?.textsRead === 0) run.uncounted.add(id);
    // Manual profiles are left alone: nobody reads their texts. People with the least data go first: newcomers
    // get a profile before veterans get a refresh.
    const subjects = ids
      .filter((id) => states.get(id)?.mode !== 'MANUAL' && states.get(id)?.state !== 'STABLE')
      .sort((a, b) => (states.get(a)?.textsRead ?? 0) - (states.get(b)?.textsRead ?? 0) || a.localeCompare(b));

    let status: RunStatus = 'completed';
    walk: for (const subjectId of subjects) {
      for (const source of sources) {
        if (this.timeUp(run)) {
          status = 'budget-exhausted';
          break walk;
        }
        const outcome = await this.processSource(run, subjectId, source);
        if (outcome === 'budget') {
          status = 'budget-exhausted';
          break walk;
        }
        if (outcome === 'aborted') {
          status = 'aborted';
          break walk;
        }
        if (outcome === 'stable') break;
      }
    }

    const summary: RunSummary = {
      startedAt: run.startedAt,
      finishedAt: this.deps.now(),
      status,
      subjects: subjects.length,
      texts: run.progress.texts,
      textsRead: run.progress.textsRead,
      failures: run.progress.failures,
    };
    await this.deps.state.recordRun(summary);
    return { status, subjects: summary.subjects, texts: summary.texts, textsRead: summary.textsRead, failures: summary.failures };
  }

  private async processSource(run: Run, subjectId: string, source: TextSourcePort): Promise<Outcome> {
    const saved = await this.deps.state.getCursor(subjectId, source.id);
    const since = saved?.since;
    let cursor = saved?.cursor;

    for (;;) {
      if (this.timeUp(run)) return 'budget';

      let page;
      try {
        page = await this.readAs(run, subjectId, source, {
          subjectId,
          ...(since ? { since } : {}),
          ...(cursor ? { cursor } : {}),
        });
      } catch (error) {
        console.warn(`Source ${source.id} failed for ${subjectId}:`, error instanceof Error ? error.message : error);
        run.progress.failures += 1;
        return 'failed';
      }

      const own = page.items.filter((item) => item.authorId === subjectId);
      const unseen = new Set(
        await this.deps.state.filterUnprocessed(
          source.id,
          own.map((item) => item.textId),
          run.uncounted.has(subjectId) ? subjectId : undefined,
        ),
      );
      const fresh = own.filter((item) => unseen.has(item.textId));
      const blank = fresh.filter((item) => item.text.trim() === '');
      if (blank.length > 0) {
        await this.deps.state.markProcessed(source.id, blank.map((item) => item.textId), this.deps.now(), subjectId);
      }
      const readable = fresh.filter((item) => item.text.trim() !== '');

      for (let start = 0; start < readable.length; start += this.options.batchSize) {
        if (this.timeUp(run)) return 'budget';
        const outcome = await this.analyseBatch(run, subjectId, source, readable.slice(start, start + this.options.batchSize));
        if (outcome !== 'done') return outcome;
      }

      if (page.nextCursor) {
        cursor = page.nextCursor;
        await this.deps.state.saveCursor({
          subjectId,
          sourceId: source.id,
          cursor,
          ...(since ? { since } : {}),
        });
        continue;
      }
      await this.deps.state.saveCursor({ subjectId, sourceId: source.id, since: run.startedAt });
      return 'done';
    }
  }

  /**
   * Reads as the person themself first: the Graph only returns what they may see, and their own words are
   * always among it. When that identity is refused (customers, accounts outside the organization, people who
   * never consented) it reads as the admin instead, and remembers it for the rest of the run.
   */
  private async readAs(run: Run, subjectId: string, source: TextSourcePort, request: ReadRequest): Promise<TextPage> {
    if (!run.refused.has(subjectId)) {
      try {
        return await source.readPage({ actingAs: subjectId }, request);
      } catch (error) {
        if (!(error instanceof IdentityRefusedError) || subjectId === run.fallbackId) throw error;
        run.refused.add(subjectId);
      }
    }
    return source.readPage({ actingAs: run.fallbackId }, request);
  }

  private async analyseBatch(
    run: Run,
    subjectId: string,
    source: TextSourcePort,
    batch: readonly TextItem[],
  ): Promise<Outcome> {
    await this.throttle(run.progress);
    try {
      const observation = await this.deps.analyzer.analyze(batch.map((item) => this.clip(item.text)));
      const weight = batch.reduce((sum, item) => sum + item.weight, 0);
      const result = await this.deps.profiles.applyAiObservation(subjectId, observation, weight, {
        sourceId: source.id,
        texts: batch.length,
      });
      run.progress.consecutiveFailures = 0;
      // Not applied: the profile went manual or stable meanwhile. The texts stay unprocessed, so they are read
      // later if the profile ever goes back to learning.
      if (!result.applied) return 'stable';
      await this.deps.state.markProcessed(source.id, batch.map((item) => item.textId), this.deps.now(), subjectId);
      run.progress.texts += batch.length;
      run.progress.textsRead += weight;
      return result.state === 'STABLE' ? 'stable' : 'done';
    } catch (error) {
      if (error instanceof AnalysisRejectedError) return this.skipRefused(run, subjectId, source, batch);
      console.warn('Analysis of a batch failed:', error instanceof Error ? error.message : error);
      run.progress.failures += 1;
      run.progress.consecutiveFailures += 1;
      // The batch is not marked as processed, so the next run tries it again.
      return run.progress.consecutiveFailures >= this.options.maxConsecutiveFailures ? 'aborted' : 'failed';
    }
  }

  /**
   * The analyzer refused a batch. A batch is split to find which texts it refuses; a single refused text is
   * marked as processed so it is not sent again. No counters change for it and it is not a failure.
   */
  private async skipRefused(
    run: Run,
    subjectId: string,
    source: TextSourcePort,
    batch: readonly TextItem[],
  ): Promise<Outcome> {
    if (batch.length > 1) {
      for (const item of batch) {
        const outcome = await this.analyseBatch(run, subjectId, source, [item]);
        if (outcome !== 'done') return outcome;
      }
      return 'done';
    }
    console.warn('The analyzer refused a text; it is skipped from now on.');
    await this.deps.state.markProcessed(source.id, batch.map((item) => item.textId), this.deps.now(), subjectId);
    return 'done';
  }

  private async throttle(progress: Progress): Promise<void> {
    const interval = this.options.minCallIntervalMs;
    if (interval > 0 && progress.lastCallAt !== undefined) {
      const wait = progress.lastCallAt + interval - this.deps.now().getTime();
      if (wait > 0) await this.deps.sleep(wait);
    }
    progress.lastCallAt = this.deps.now().getTime();
  }

  private timeUp(run: Run): boolean {
    return this.deps.now().getTime() - run.startedAt.getTime() >= this.options.budgetMs;
  }

  private clip(text: string): string {
    return text.trim().slice(0, this.options.maxTextChars);
  }
}

function empty(status: RunStatus): RunResult {
  return { status, subjects: 0, texts: 0, textsRead: 0, failures: 0 };
}

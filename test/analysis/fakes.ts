import type { AiObservation } from '../../src/profile/services/domain/blend';
import { ALL_TRAITS, type TraitScores } from '../../src/profile/services/domain/disc';
import {
  AnalysisRejectedError,
  IdentityRefusedError,
  type ReadRequest,
  type RunContext,
  type RunSummary,
  type SourceCursor,
  type TextItem,
  type TextPage,
} from '../../src/analysis/services/domain/analysis';
import type {
  AnalysisQueuePort,
  AnalysisStateRepository,
  RunLeasePort,
  SubjectDirectoryPort,
  TextSourcePort,
  TraitAnalyzerPort,
} from '../../src/analysis/services/ports/analysis.ports';

export function observation(value: number, overrides: Partial<TraitScores> = {}): AiObservation {
  const traits = {
    ...(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, value])) as TraitScores),
    ...overrides,
  };
  return { traits, reasons: { D: 'Direct and decisive' } };
}

export function text(textId: string, authorId: string, body = `text ${textId}`, weight = 1): TextItem {
  return { textId, authorId, createdAt: new Date('2026-12-01T09:00:00Z'), text: body, weight };
}

export class FakeDirectory implements SubjectDirectoryPort {
  constructor(private readonly ids: readonly string[]) {}

  async listSubjectIds(): Promise<string[]> {
    return [...this.ids];
  }
}

/** A script of pages per person: page N is returned for cursor "N" (the first page has no cursor). */
export class FakeTextSource implements TextSourcePort {
  readonly requests: ReadRequest[] = [];
  readonly contexts: RunContext[] = [];
  failFor = new Set<string>();
  /** Identities the Graph turns away, as it does for people who may not query the organization. */
  refuseIdentities = new Set<string>();

  constructor(
    readonly id: string,
    private readonly pagesBySubject: Record<string, TextItem[][]>,
  ) {}

  async readPage(context: RunContext, request: ReadRequest): Promise<TextPage> {
    this.requests.push(request);
    this.contexts.push(context);
    if (this.refuseIdentities.has(context.actingAs)) throw new IdentityRefusedError('not permitted');
    if (this.failFor.has(request.subjectId)) throw new Error('source unavailable');
    const pages = this.pagesBySubject[request.subjectId] ?? [];
    const index = request.cursor ? Number(request.cursor) : 0;
    const items = pages[index] ?? [];
    return index + 1 < pages.length ? { items, nextCursor: String(index + 1) } : { items };
  }
}

export class FakeAnalyzer implements TraitAnalyzerPort {
  readonly calls: string[][] = [];
  failures = 0;
  /** Texts containing any of these make the analyzer refuse the whole call, as a content policy would. */
  refuseContaining: string[] = [];
  /** Called after every analyze, to let a test move the clock. */
  onCall: () => void = () => undefined;

  constructor(private readonly result: AiObservation = observation(6)) {}

  async analyze(texts: readonly string[]): Promise<AiObservation> {
    this.calls.push([...texts]);
    this.onCall();
    if (texts.some((body) => this.refuseContaining.some((marker) => body.includes(marker)))) {
      throw new AnalysisRejectedError('refused by content policy');
    }
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error('analyzer unavailable');
    }
    return this.result;
  }
}

export class InMemoryAnalysisState implements AnalysisStateRepository {
  readonly cursors = new Map<string, SourceCursor>();
  readonly processed = new Set<string>();
  readonly processedBy = new Map<string, string>();
  runs: RunSummary[] = [];

  private key(subjectId: string, sourceId: string): string {
    return `${subjectId}|${sourceId}`;
  }

  async getCursor(subjectId: string, sourceId: string): Promise<SourceCursor | undefined> {
    return this.cursors.get(this.key(subjectId, sourceId));
  }

  async saveCursor(cursor: SourceCursor): Promise<void> {
    this.cursors.set(this.key(cursor.subjectId, cursor.sourceId), cursor);
  }

  async filterUnprocessed(sourceId: string, textIds: readonly string[], reclaimFor?: string): Promise<string[]> {
    return textIds.filter((id) => {
      const key = `${sourceId}|${id}`;
      if (reclaimFor && !this.processedBy.has(key)) return true;
      return !this.processed.has(key);
    });
  }

  async markProcessed(sourceId: string, textIds: readonly string[], _at: Date, subjectId: string): Promise<void> {
    for (const id of textIds) {
      this.processed.add(`${sourceId}|${id}`);
      this.processedBy.set(`${sourceId}|${id}`, subjectId);
    }
  }

  async forgetSubject(subjectId: string): Promise<void> {
    for (const key of [...this.cursors.keys()]) if (key.startsWith(`${subjectId}|`)) this.cursors.delete(key);
    for (const [key, owner] of [...this.processedBy]) {
      if (owner !== subjectId) continue;
      this.processed.delete(key);
      this.processedBy.delete(key);
    }
  }

  async recordRun(summary: RunSummary): Promise<void> {
    this.runs.push(summary);
  }

  async lastRun(): Promise<RunSummary | undefined> {
    return this.runs.at(-1);
  }
}

export class FakeLease implements RunLeasePort {
  heldBy: string | undefined;

  async acquire(owner: string): Promise<boolean> {
    if (this.heldBy && this.heldBy !== owner) return false;
    this.heldBy = owner;
    return true;
  }

  async release(owner: string): Promise<void> {
    if (this.heldBy === owner) this.heldBy = undefined;
  }
}

export class FakeQueue implements AnalysisQueuePort {
  enqueued = 0;

  async enqueue(): Promise<void> {
    this.enqueued += 1;
  }
}

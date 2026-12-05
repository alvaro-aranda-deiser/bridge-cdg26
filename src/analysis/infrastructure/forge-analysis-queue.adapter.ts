import { Queue } from '@forge/events';
import type { AnalysisQueuePort } from '../services/ports/analysis.ports';

/** Adapter: the async events queue whose consumer runs the analysis with the full 15 minutes (see manifest.yml). */
export class ForgeAnalysisQueue implements AnalysisQueuePort {
  private readonly queue = new Queue({ key: 'analysis-queue' });

  async enqueue(): Promise<void> {
    await this.queue.push({ body: { reason: 'analysis-run' } });
  }
}

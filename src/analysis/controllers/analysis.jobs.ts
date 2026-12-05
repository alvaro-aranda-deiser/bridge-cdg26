import type { AnalysisService } from '../services/analysis.service';

/** Scheduled trigger: only asks for a run, so the work happens in the queue consumer with the full 15 minutes. */
export function createAnalysisScheduler(service: AnalysisService): () => Promise<void> {
  return () => service.requestRun();
}

/**
 * Queue consumer. When a run spends its time budget it saves its place and returns `budget-exhausted`;
 * this asks for the next one right away, so a large Graph is read in as many steps as it needs.
 */
export function createAnalysisConsumer(service: AnalysisService): () => Promise<void> {
  return async () => {
    const result = await service.run();
    console.log(
      `Analysis run: ${result.status} (${result.subjects} people, ${result.textsRead} texts, ${result.failures} failures)`,
    );
    if (result.status === 'budget-exhausted') await service.requestRun();
  };
}

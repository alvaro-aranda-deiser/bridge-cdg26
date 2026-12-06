import type { AnalysisRunDto, AnalysisRunStatus } from '@contracts/analysis/analysis';
import Button from '@atlaskit/button/new';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getAnalysisStatus, runAnalysisNow } from '../api/analysis-api';
import { formatTexts } from '../people/disc-meta';

const STATUS_TEXT: Record<AnalysisRunStatus, string> = {
  completed: 'Finished',
  'budget-exhausted': 'Paused, continuing in the next run',
  aborted: 'Stopped after repeated analysis errors',
  disabled: 'Skipped: AI tuning is off',
  'no-identity': 'Skipped: no admin is recorded to read as',
  'already-running': 'Skipped: another run was in progress',
};

const POLL_MS = 10_000;
const POLL_FOR_MS = 5 * 60_000;

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** Automated analysis: when it last ran, what it did, and a button to run it now. For Bridge admins. */
export function AnalysisCard({ aiTuningEnabled }: { aiTuningEnabled: boolean }) {
  const [lastRun, setLastRun] = useState<AnalysisRunDto | null | undefined>(undefined);
  const [queuedAt, setQueuedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const knownFinish = useRef<string | null>(null);

  const refresh = useCallback(() => {
    getAnalysisStatus()
      .then((status) => {
        setLastRun(status.lastRun);
        // A run that finished after we asked for one ends the waiting.
        if (status.lastRun && status.lastRun.finishedAt !== knownFinish.current) setQueuedAt(null);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'));
  }, []);

  useEffect(refresh, [refresh]);

  useEffect(() => {
    if (queuedAt === null) return undefined;
    const timer = setInterval(() => {
      if (Date.now() - queuedAt > POLL_FOR_MS) setQueuedAt(null);
      else refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [queuedAt, refresh]);

  const run = () => {
    setBusy(true);
    setError(null);
    knownFinish.current = lastRun?.finishedAt ?? null;
    runAnalysisNow()
      .then(() => setQueuedAt(Date.now()))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'))
      .finally(() => setBusy(false));
  };

  return (
    <section className="card settings-card" aria-labelledby="analysis-title">
      <div className="settings-row">
        <div>
          <h3 id="analysis-title" className="settings-title">
            Automatic analysis
          </h3>
          <p className="settings-text">
            Runs once a day, and admins can run it now. It reads each person's texts as that person. When the Teamwork Graph does not allow
            that (customers, accounts outside the organization), it reads as the admin who switched AI tuning on, so
            it only sees what that admin can see. Texts are analysed in memory and never stored: Bridge keeps traits, reasons
            and counters.
          </p>
        </div>
        <div className="settings-toggle">
          <Button appearance="primary" isDisabled={busy || queuedAt !== null || !aiTuningEnabled} onClick={run}>
            {queuedAt !== null ? 'Running…' : 'Run now'}
          </Button>
        </div>
      </div>
      {error && <p className="settings-text">Could not reach the analysis: {error}</p>}
      <span className="settings-status">
        {!aiTuningEnabled && 'AI tuning is off, so nothing runs.'}
        {aiTuningEnabled && lastRun === undefined && 'Loading…'}
        {aiTuningEnabled && lastRun === null && 'It has not run yet.'}
        {aiTuningEnabled &&
          lastRun &&
          `${STATUS_TEXT[lastRun.status]} · ${formatWhen(lastRun.finishedAt)} · ${formatTexts(lastRun.textsRead)} texts from ${lastRun.subjects} people${lastRun.failures > 0 ? ` · ${lastRun.failures} errors` : ''}`}
      </span>
    </section>
  );
}

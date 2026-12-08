import type { AnalysisRunDto, AnalysisRunStatus } from '@contracts/analysis/analysis';
import Button from '@atlaskit/button/new';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getAnalysisStatus, runAnalysisNow } from '../api/analysis-api';
import { textsLabel } from '../people/disc-meta';

const STATUS_TEXT: Record<AnalysisRunStatus, string> = {
  completed: 'Finished',
  'budget-exhausted': 'Paused, continuing in the next run',
  aborted: 'Stopped after repeated analysis errors',
  disabled: 'Skipped: AI analysis is off',
  'no-identity': 'Skipped: no admin is recorded to read as',
  'already-running': 'Skipped: another run was in progress',
};

const POLL_MS = 10_000;
const POLL_FOR_MS = 5 * 60_000;

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** Last run and a button to run the analysis now. Rendered only while AI analysis is on. */
export function RunPanel() {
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
    <div className="analysis-run" aria-labelledby="run-title">
      <div className="settings-row analysis-run-row">
        <div>
          <h4 id="run-title" className="settings-subtitle">
            Analysis runs
          </h4>
          <p className="settings-text">
            {lastRun === undefined && 'Loading…'}
            {lastRun === null && 'It has not run yet. It runs once a day, or now if you click Run now.'}
            {lastRun &&
              `${STATUS_TEXT[lastRun.status]} · ${formatWhen(lastRun.finishedAt)} · ${textsLabel(lastRun.texts)} from ${lastRun.subjects} people${lastRun.failures > 0 ? ` · ${lastRun.failures} errors` : ''}`}
          </p>
          {lastRun && <p className="muted small">Runs once a day.</p>}
          {error && <p className="settings-text">Could not reach the analysis: {error}</p>}
        </div>
        <div className="settings-toggle">
          <Button appearance="primary" isDisabled={busy || queuedAt !== null} onClick={run}>
            {queuedAt !== null ? 'Running…' : 'Run now'}
          </Button>
        </div>
      </div>
    </div>
  );
}

import type { SettingsDto, SourceDto } from '@contracts/settings/settings';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import { useState } from 'react';
import { setAiTuning, setSourceEnabled } from '../api/settings-api';
import { RunPanel } from './AnalysisCard';

function SourceRow({
  source,
  busy,
  onToggle,
}: {
  source: SourceDto;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  const connected = source.status === 'CONNECTED';
  return (
    <li className="source-row">
      <div>
        <div className="source-name">{source.name}</div>
        <div className="muted small">{source.detail}</div>
      </div>
      <div className="source-control">
        <span className={connected ? 'status-pill status-ok' : 'status-pill'}>
          {connected ? 'Connected' : 'Not connected'}
        </span>
        <Toggle
          id={`source-${source.id}`}
          label={`Connect ${source.name}`}
          isChecked={connected}
          isDisabled={busy}
          onChange={(event) => onToggle(event.currentTarget.checked)}
        />
      </div>
    </li>
  );
}

/** Site-wide settings for Bridge admins: the AI analysis switch, with its runs and the text sources it reads. */
export function SettingsScreen({
  settings,
  onChanged,
}: {
  settings: SettingsDto;
  onChanged: (settings: SettingsDto) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = (change: Promise<SettingsDto>) => {
    setBusy(true);
    setError(null);
    change
      .then(onChanged)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'))
      .finally(() => setBusy(false));
  };
  const toggle = (enabled: boolean) => save(setAiTuning(enabled));
  const on = settings.aiTuningEnabled;

  return (
    <>
      <div className="page-head">
        <h2 className="page-title">Settings</h2>
        <p className="page-intro">Only Bridge admins can change these settings. They apply to everyone in Bridge.</p>
      </div>
      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not save the setting">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}

      <section className="card settings-card" aria-labelledby="ai-title">
        <div className="settings-row">
          <div>
            <h3 id="ai-title" className="settings-title">
              AI analysis
            </h3>
            <p className="settings-text">
              {on
                ? 'Profiles update themselves from what people write. Profiles switched to manual are never analysed.'
                : 'Bridge builds DISC profiles from the written text people already produce in Jira and Confluence. Manual profiles keep working without it.'}
            </p>
          </div>
          <div className="settings-toggle">
            <Toggle
              id="ai-analysis"
              size="large"
              label="AI analysis"
              isChecked={on}
              isDisabled={busy}
              onChange={(event) => toggle(event.currentTarget.checked)}
            />
          </div>
        </div>

        {!on && (
          <ul className="assurance-list">
            <li>Written text only</li>
            <li>Texts are never stored</li>
            <li>You choose the sources</li>
          </ul>
        )}

        {on && (
          <>
            <RunPanel />

            <div className="analysis-sources" aria-labelledby="sources-title">
              <h4 id="sources-title" className="settings-subtitle">
                Sources
              </h4>
              <ul className="source-list">
                {settings.sources.map((source) => (
                  <SourceRow
                    key={source.id}
                    source={source}
                    busy={busy}
                    onToggle={(enabled) => save(setSourceEnabled(source.id, enabled))}
                  />
                ))}
              </ul>
            </div>
          </>
        )}

        <details className="how-it-works">
          <summary>How it works</summary>
          <ul>
            <li>Bridge reads text through the Teamwork Graph: what people write and the transcript of their Loom videos. It never analyses audio, video, tone or gestures.</li>
            <li>Texts are analysed in memory and never stored: Bridge keeps traits, reasons and counters.</li>
            <li>
              It reads each person's texts as that person. When the Teamwork Graph does not allow that (customers,
              accounts outside the organization), it reads as the admin who switched AI analysis on, so it only sees
              what that admin can see.
            </li>
            <li>
              Data reliability grows with every text: low under 3, medium from 3, high from 10, where the AI stops changing the
              profile.
            </li>
            <li>
              A Confluence page counts for half a comment when nobody else edited it, and for a quarter when others
              did.
            </li>
            <li>
              When AI analysis is off, automatic profiles keep what was last calculated and stop updating. Nothing is
              deleted.
            </li>
          </ul>
        </details>
      </section>
    </>
  );
}

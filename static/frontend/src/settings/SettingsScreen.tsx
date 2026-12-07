import type { SettingsDto, SourceDto } from '@contracts/settings/settings';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import { useState } from 'react';
import { setAiTuning, setSourceEnabled } from '../api/settings-api';
import { AnalysisCard } from './AnalysisCard';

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

/** Site-wide settings for Bridge admins: the AI tuning switch and the text sources the AI reads. */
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

  return (
    <>
      <div className="page-head">
        <h2 className="page-title">Settings</h2>
        <p className="page-intro">Only Jira site admins can change these settings. They apply to everyone in Bridge.</p>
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
              AI tuning
            </h3>
            <p className="settings-text">
              When on, the AI reads what each person writes and builds their profile, unless someone switched that
              profile to manual mode: manual profiles are never analysed. Confidence grows with every text it reads:
              low under 3, medium from 3, high from 10, where the AI stops changing the profile. When off, no profile
              is analysed.
            </p>
          </div>
          <div className="settings-toggle">
            <Toggle
              id="ai-tuning"
              size="large"
              label="AI tuning"
              isChecked={settings.aiTuningEnabled}
              isDisabled={busy}
              onChange={(event) => toggle(event.currentTarget.checked)}
            />
          </div>
        </div>
        <span className="settings-status">
          {settings.aiTuningEnabled ? 'On for everyone (default)' : 'Off for everyone'}
        </span>
      </section>

      <AnalysisCard aiTuningEnabled={settings.aiTuningEnabled} />

      <section className="card settings-card" aria-labelledby="sources-title">
        <h3 id="sources-title" className="settings-title">
          Sources the AI reads
        </h3>
        <p className="settings-text">
          Bridge reads only written text, through the Teamwork Graph. It never analyses voice, video or gestures. Only
          the sources you connect are read in each analysis run. A Confluence page counts for half a comment when nobody
          else edited it, and for a quarter when others did.
        </p>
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
      </section>
    </>
  );
}

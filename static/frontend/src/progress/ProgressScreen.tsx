import type { DiscColor, ProgressDto, SuggestionType } from '@contracts/progress/progress';
import Avatar from '@atlaskit/avatar';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { type ReactNode, useEffect, useState } from 'react';
import { getMyProgress } from '../api/progress-api';
import { ColorChip } from '../people/ColorChip';
import { COLOR_META, COLOR_ORDER, COLOR_SOFT } from '../people/disc-meta';

const TYPE_LABEL: Record<SuggestionType, string> = {
  STRUCTURE: 'Structure',
  TONE: 'Tone',
  LENGTH: 'Length',
  DETAIL: 'Level of detail',
  CALL_TO_ACTION: 'Clear ask',
};

const WORKS_WITH: Record<DiscColor, string> = {
  D: 'Short messages that lead with the decision are exactly what works with someone whose predominant style is Dominance.',
  I: 'Warm, energetic messages that still get to the point work well with someone whose predominant style is Influence.',
  S: 'Explaining the reason before a change and giving time to answer is exactly what works with someone whose predominant style is Steadiness.',
  C: 'Clear, precise messages with the data to back them are exactly what works with someone whose predominant style is Conscientiousness.',
};

const monthName = (iso: string): string => new Date(iso).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' });

const format = (value: number | null): string => (value === null ? '–' : value.toFixed(1));

function Card({ title, subtitle, children, className }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`card progress-card ${className ?? ''}`}>
      <h3 className="progress-card-title">{title}</h3>
      {subtitle && <p className="muted progress-card-subtitle">{subtitle}</p>}
      {children}
    </section>
  );
}

function Kpi({ label, value, note, highlight }: { label: string; value: string; note: string; highlight?: string }) {
  return (
    <div className={`card kpi${highlight ? ' kpi-good' : ''}`}>
      <span className="kpi-head">
        <span className="muted small">{label}</span>
        {highlight && <Lozenge appearance="success" isBold>{highlight}</Lozenge>}
      </span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-note">{note}</span>
    </div>
  );
}

/** A KPI is worth highlighting when the author has clearly got better at it; never a comparison between people. */
const HALVED = 0.5;
const MOSTLY_NO_CHANGES = 0.75;

function suggestionsHighlight(current: number | null, starting: number | null): string | undefined {
  if (current === null || starting === null || current >= starting) return undefined;
  return current <= starting * HALVED ? 'Great progress' : 'Improving';
}

function noChangesHighlight(count: number, of: number): string | undefined {
  return of > 0 && count / of >= MOSTLY_NO_CHANGES ? 'Great progress' : undefined;
}

function Trend({ progress }: { progress: ProgressDto }) {
  const peak = Math.max(1, ...progress.months.map((month) => month.average ?? 0));
  const last = progress.months.length - 1;
  return (
    <>
      <div className="trend" role="img" aria-label="Suggestions per message by month, oldest first">
        {progress.months.map((month, index) => (
          <div key={month.start} className="trend-column">
            <span className="trend-value">{format(month.average)}</span>
            <div
              className={index === last ? 'trend-bar trend-bar-now' : 'trend-bar'}
              style={{ height: `${month.average === null ? 2 : Math.max(4, Math.round((month.average / peak) * 180))}px` }}
            />
          </div>
        ))}
      </div>
      <div className="trend-labels">
        {progress.months.map((month) => (
          <span key={month.start}>{monthName(month.start)}</span>
        ))}
      </div>
    </>
  );
}

function ByColor({ progress }: { progress: ProgressDto }) {
  const peak = Math.max(1, ...progress.byColor.flatMap((entry) => [entry.before ?? 0, entry.after ?? 0]));
  const width = (value: number | null) => `${value === null ? 0 : Math.round((value / peak) * 100)}%`;
  return (
    <>
      {COLOR_ORDER.map((color) => {
        const entry = progress.byColor.find((item) => item.color === color);
        return (
          <div key={color} className="by-color">
            <div className="by-color-head">
              <span className="by-color-name">
                <span className="color-dot" style={{ background: COLOR_SOFT[color].bar }} />
                {COLOR_META[color].name}
              </span>
              <span className="muted">
                {entry?.before == null ? (
                  entry?.after == null ? (
                    'No suggestions yet'
                  ) : (
                    <>
                      Now <strong>{format(entry.after)}</strong> · nothing to compare with yet
                    </>
                  )
                ) : (
                  <>
                    Before {format(entry.before)} · Now <strong>{format(entry.after ?? null)}</strong>
                  </>
                )}
              </span>
            </div>
            {entry?.before != null && (
              <div className="mini-track">
                <div className="mini-fill mini-before" style={{ width: width(entry.before) }} />
              </div>
            )}
            <div className="mini-track">
              <div className="mini-fill mini-after" style={{ width: width(entry?.after ?? null) }} />
            </div>
          </div>
        );
      })}
      <div className="legend muted small">
        <span><span className="legend-swatch mini-before" /> At the start</span>
        <span><span className="legend-swatch mini-after" /> Now</span>
      </div>
    </>
  );
}

/** "My progress": how much the coach needs to help the caller, over time. Their own data only. */
export function ProgressScreen() {
  const [progress, setProgress] = useState<ProgressDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyProgress()
      .then(setProgress)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'));
  }, []);

  return (
    <>
      <div className="page-head progress-head">
        <div>
          <p className="page-intro">
            How much the coach needs to help you, over time. This measures how you communicate, never who you are.
          </p>
        </div>
        <span className="private-badge">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <rect x="2.5" y="6" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          Only you can see this page
        </span>
      </div>

      {error && (
        <SectionMessage appearance="error" title="Could not load your progress">
          <p>{error}</p>
        </SectionMessage>
      )}
      {!error && progress === null && <Spinner label="Loading your progress" />}

      {progress !== null && progress.totalRequests === 0 && (
        <Card title="No coaching requests yet">
          <p className="muted">
            Ask Bridge Coach in Rovo to review a draft message. Your progress appears here as you write more messages.
            Bridge keeps counters only, never the text of your messages.
          </p>
        </Card>
      )}

      {progress !== null && progress.totalRequests > 0 && (
        <div className="progress-grid">
          {progress.congratulation && (
            <section className="congrats" aria-labelledby="congrats-title">
              <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="16" fill="#FFFFFF" />
                <path d="M11 18.5 L16 23 L25 13" fill="none" stroke="#216E4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div>
                <h3 id="congrats-title" className="congrats-title">
                  Your last 3 messages to {progress.congratulation.displayName} needed no changes
                </h3>
                {progress.congratulation.color && <p className="congrats-text">{WORKS_WITH[progress.congratulation.color]}</p>}
              </div>
            </section>
          )}

          <div className="kpis">
            <Kpi label="Coaching requests" value={String(progress.totalRequests)} note={`${progress.requestsLast30Days} in the last 30 days`} />
            <Kpi
              label="Suggestions per message"
              value={format(progress.suggestionsPerMessage)}
              note={
                progress.startingSuggestionsPerMessage !== null
                  ? `${
                      progress.suggestionsPerMessage !== null && progress.suggestionsPerMessage < progress.startingSuggestionsPerMessage
                        ? 'Down from'
                        : 'Started at'
                    } ${format(progress.startingSuggestionsPerMessage)}`
                  : 'Needs a few more messages to compare'
              }
              highlight={suggestionsHighlight(progress.suggestionsPerMessage, progress.startingSuggestionsPerMessage)}
            />
            <Kpi
              label="Messages with no changes needed"
              value={`${progress.noChanges.of > 0 ? Math.round((progress.noChanges.count / progress.noChanges.of) * 100) : 0}%`}
              note={`${progress.noChanges.count} of ${progress.noChanges.of} messages`}
              highlight={noChangesHighlight(progress.noChanges.count, progress.noChanges.of)}
            />
          </div>

          <div className="progress-row">
            <Card className="grow-2" title="Suggestions per message" subtitle="Average per month, last 6 months">
              <Trend progress={progress} />
            </Card>
            <Card className="grow-1" title="By receiver's style" subtitle="Suggestions per message to each style">
              <ByColor progress={progress} />
            </Card>
          </div>

          <div className="progress-row">
            <Card className="grow-1" title="People you improved with most">
              {progress.improved.length === 0 ? (
                <p className="muted">Not enough messages to the same person yet.</p>
              ) : (
                <ul className="improved-list">
                  {progress.improved.map((entry) => (
                    <li key={entry.displayName} className="improved-row">
                      <Avatar name={entry.displayName} src={entry.avatarUrl} size="medium" />
                      <div className="improved-name">
                        <span>{entry.displayName}</span>
                        <span className="improved-meta">
                          {entry.color && <ColorChip color={entry.color} />}
                          <span className="muted small">
                            {entry.consultations} {entry.consultations === 1 ? 'message' : 'messages'} checked
                          </span>
                        </span>
                      </div>
                      <span className="muted small improved-figures">
                        From {format(entry.before)} to <strong>{format(entry.after)}</strong>
                        <br />
                        suggestions per message
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="grow-1" title="What the coach suggests most" subtitle="Share of all suggestions you received">
              {progress.types.length === 0 ? (
                <p className="muted">No suggestions yet: your messages needed no changes.</p>
              ) : (
                progress.types.map((entry) => (
                  <div key={entry.type} className="type-row">
                    <span>{TYPE_LABEL[entry.type]}</span>
                    <div className="type-track">
                      <div className="type-fill" style={{ width: `${entry.percent}%` }} />
                    </div>
                    <strong className="type-percent">{entry.percent}%</strong>
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

import type { DiscColor, ProfileDetailDto } from '@contracts/profile/profile';
import Avatar from '@atlaskit/avatar';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useCallback, useEffect, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';
import { ConfidenceMeter } from './ConfidenceMeter';
import { COLOR_META, COLOR_ORDER, COLOR_SOFT, TRAIT_LABEL, TRAITS_BY_COLOR, confidenceOf, formatTexts } from './disc-meta';
import { DiscWheel } from './DiscWheel';
import { ProfileDialog } from './ProfileDialog';

type Load = { status: 'loading' } | { status: 'ready'; profile: ProfileDetailDto } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Person detail: wheel, colour cards, traits, how to write to them, history, and quick example profiles. */
export function ProfileView({
  api,
  accountId,
  backLabel,
  onBack,
  onChanged,
}: {
  api: ProfileApi;
  accountId: string;
  backLabel: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    api
      .getProfile(accountId)
      .then((profile) => setLoad({ status: 'ready', profile }))
      .catch((cause: unknown) => setLoad({ status: 'error', message: messageOf(cause) }));
  }, [api, accountId]);

  useEffect(() => {
    setLoad({ status: 'loading' });
    reload();
  }, [reload]);

  const fill = (color: DiscColor) => {
    setBusy(true);
    setError(null);
    api
      .applyPreset({ accountId, color })
      .then((profile) => {
        setLoad({ status: 'ready', profile });
        onChanged();
      })
      .catch((cause: unknown) => setError(messageOf(cause)))
      .finally(() => setBusy(false));
  };

  const changed = () => {
    reload();
    onChanged();
  };

  return (
    <div>
      <div className="back">
        <Button appearance="subtle" onClick={onBack}>
          ← {backLabel}
        </Button>
      </div>
      {load.status === 'loading' && <Spinner label="Loading profile" />}
      {load.status === 'error' && (
        <SectionMessage appearance="error" title="Could not load the profile">
          <p>{load.message}</p>
        </SectionMessage>
      )}
      {load.status === 'ready' && (
        <Ready
          profile={load.profile}
          error={error}
          busy={busy}
          onFill={fill}
          onEdit={() => setEditing(true)}
        />
      )}
      {editing && (
        <ProfileDialog api={api} accountId={accountId} onClose={() => setEditing(false)} onChanged={changed} />
      )}
    </div>
  );
}

function Ready({
  profile,
  error,
  busy,
  onFill,
  onEdit,
}: {
  profile: ProfileDetailDto;
  error: string | null;
  busy: boolean;
  onFill: (color: DiscColor) => void;
  onEdit: () => void;
}) {
  const confidence = confidenceOf(profile);
  return (
    <>
      <header className="detail-header">
        <Avatar name={profile.displayName} src={profile.avatarUrl} size="xlarge" />
        <div>
          <Heading size="xlarge">{profile.displayName}</Heading>
          <div className="chips">
            <ConfidenceMeter confidence={confidence} />
            <span className="muted">{formatTexts(profile.textsRead)} texts analysed</span>
          </div>
        </div>
        <div className="detail-actions">
          <Button appearance="primary" onClick={onEdit}>
            Adjust traits
          </Button>
        </div>
      </header>

      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not apply the example">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}

      {profile.state === 'NO_DATA' && (
        <div className="banner">
          <SectionMessage title="No profile yet">
            <p>
              Adjust the traits by hand, or start from an example profile below. Bridge only advises once a profile
              exists.
            </p>
          </SectionMessage>
        </div>
      )}

      <div className="detail-grid">
        <section className="card">
          <Heading size="small">DISC profile</Heading>
          <div className="wheel">
            <DiscWheel
              traits={profile.scores ? profile.traits : null}
              label={`DISC profile wheel for ${profile.displayName}`}
            />
          </div>
          <div className="score-cards">
            {COLOR_ORDER.map((color) => (
              <div
                key={color}
                className="score-card"
                style={{ background: COLOR_SOFT[color].bg, color: COLOR_SOFT[color].fg }}
              >
                <div className="score-card-value">{profile.scores ? profile.scores[color] : '–'}</div>
                <div className="score-card-name">{COLOR_META[color].name}</div>
                {profile.predominant.includes(color) && <Lozenge isBold>Predominant</Lozenge>}
              </div>
            ))}
          </div>
        </section>

        <div className="detail-column">
          <section className="card">
            <Heading size="small">How to write to {profile.displayName}</Heading>
            {profile.guidance.length === 0 ? (
              <p className="muted">Guidance appears once there is a profile.</p>
            ) : (
              profile.guidance.map((entry) => (
                <div key={entry.color} className="guidance">
                  <h3 className="trait-group-title">
                    <span className="color-dot" style={{ background: COLOR_META[entry.color].hex }} />
                    {COLOR_META[entry.color].name}
                  </h3>
                  <p className="muted">{entry.summary}</p>
                  <div className="do-dont">
                    <div>
                      <strong>Do</strong>
                      <ul>
                        {entry.dos.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <strong>Avoid</strong>
                      <ul>
                        {entry.donts.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="card">
            <Heading size="small">Traits</Heading>
            {COLOR_ORDER.map((color) => (
              <div key={color} className="trait-group">
                {TRAITS_BY_COLOR[color].map((trait) => (
                  <div key={trait} className="trait-bar-row">
                    <span>{TRAIT_LABEL[trait]}</span>
                    <div className="trait-bar" aria-hidden="true">
                      <div
                        className="trait-bar-fill"
                        style={{ width: `${profile.traits[trait] * 10}%`, background: COLOR_SOFT[color].bar }}
                      />
                    </div>
                    <span className="trait-value">{profile.traits[trait]}</span>
                  </div>
                ))}
              </div>
            ))}
          </section>

          <section className="card">
            <Heading size="small">Example profiles</Heading>
            <p className="muted">Fill every trait from a typical profile of one colour. Existing values are replaced.</p>
            <div className="toolbar">
              {COLOR_ORDER.map((color) => (
                <Button key={color} isDisabled={busy} onClick={() => onFill(color)}>
                  {COLOR_META[color].name}
                </Button>
              ))}
            </div>
          </section>

          <section className="card">
            <Heading size="small">History</Heading>
            {profile.history.length === 0 ? (
              <p className="muted">No changes yet.</p>
            ) : (
              <ul className="history-list">
                {profile.history.map((change) => (
                  <li key={`${change.at}-${change.trait}`}>
                    {new Date(change.at).toLocaleString()} · {TRAIT_LABEL[change.trait]} {change.from} → {change.to} (
                    {change.author.type === 'ai' ? 'automatic analysis' : 'manual'})
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

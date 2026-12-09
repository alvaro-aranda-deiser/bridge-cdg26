import type { ProfileDetailDto, ProfileMode } from '@contracts/profile/profile';
import Avatar from '@atlaskit/avatar';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useCallback, useEffect, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';
import { ConfidenceMeter } from './ConfidenceMeter';
import {
  COLOR_META,
  COLOR_ORDER,
  WHEEL_ORDER,
  COLOR_SOFT,
  MAX_TRAIT_POINTS,
  TRAIT_LABEL,
  TRAITS_BY_COLOR,
  basisLine,
  confidenceOf,
  textsLabel,
} from './disc-meta';
import { DiscWheel } from './DiscWheel';
import { Emphasis } from './Emphasis';
import { DoDontIcon } from './DoDontIcon';
import { ProfileBasis } from './ProfileBasis';
import { ProfileDialog } from './ProfileDialog';

type Load = { status: 'loading' } | { status: 'ready'; profile: ProfileDetailDto } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Person detail: wheel, colour cards, traits, how to communicate with them, and what the profile is based on, with its mode. */
export function ProfileView({
  api,
  accountId,
  backLabel,
  canEdit,
  onBack,
  onChanged,
}: {
  api: ProfileApi;
  accountId: string;
  backLabel: string;
  canEdit: boolean;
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

  const switchMode = (mode: ProfileMode) => {
    setBusy(true);
    setError(null);
    api
      .setMode(accountId, mode)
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
          canEdit={canEdit}
          onEdit={() => setEditing(true)}
          onSwitchMode={switchMode}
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
  canEdit,
  onEdit,
  onSwitchMode,
}: {
  profile: ProfileDetailDto;
  error: string | null;
  busy: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onSwitchMode: (mode: ProfileMode) => void;
}) {
  const [switchingTo, setSwitchingTo] = useState<ProfileMode | null>(null);
  const confidence = confidenceOf(profile);
  return (
    <>
      <header className="detail-header">
        <Avatar name={profile.displayName} src={profile.avatarUrl} size="xlarge" />
        <div>
          <Heading size="xlarge">{profile.displayName}</Heading>
          <div className="chips basis-chips">
            <ConfidenceMeter confidence={confidence} />
            {basisLine(profile) !== '' && <span className="muted">{basisLine(profile)}</span>}
          </div>
        </div>
        <div className="detail-actions">
          {!canEdit ? (
            <span className="muted small">Only {profile.displayName} or a Bridge admin can change this profile.</span>
          ) : profile.mode === 'AUTOMATIC' ? (
            <Button appearance="primary" isDisabled={busy} onClick={() => setSwitchingTo('MANUAL')}>
              Switch to manual mode
            </Button>
          ) : (
            <>
              <Button appearance="primary" onClick={onEdit}>
                Adjust traits
              </Button>
              {profile.automaticAvailable && (
                <Button isDisabled={busy} onClick={() => setSwitchingTo('AUTOMATIC')}>
                  Switch to automatic mode
                </Button>
              )}
            </>
          )}
        </div>
      </header>

      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not update the profile">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}

      {switchingTo && (
        <ModeDialog
          profile={profile}
          target={switchingTo}
          onCancel={() => setSwitchingTo(null)}
          onConfirm={() => {
            const mode = switchingTo;
            setSwitchingTo(null);
            onSwitchMode(mode);
          }}
        />
      )}

      {profile.state === 'NO_DATA' && (
        <div className="banner">
          <SectionMessage title="No profile yet">
            {profile.mode === 'AUTOMATIC' ? (
              <p>
                In automatic mode Bridge builds the profile from what {profile.displayName} writes, when the analysis
                runs. To set the traits yourself, switch to manual mode. Bridge only advises once a profile exists.
              </p>
            ) : (
              <p>Use "Adjust traits" to set the profile by hand. Bridge only advises once a profile exists.</p>
            )}
          </SectionMessage>
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-column">
          <section className="card">
            <Heading size="small">DISC profile</Heading>
            <div className="wheel">
              <DiscWheel
                traits={profile.scores ? profile.traits : null}
                label={`DISC profile wheel for ${profile.displayName}`}
              />
            </div>
            <div className="score-cards">
              {WHEEL_ORDER.map((color) => (
                <div
                  key={color}
                  className="score-card"
                  style={{ background: COLOR_SOFT[color].bg, color: COLOR_SOFT[color].fg }}
                >
                  <div className="score-card-value">{profile.scores ? profile.scores[color] : '–'}</div>
                  <div className="score-card-name">{COLOR_META[color].dimension}</div>
                  {profile.predominant.includes(color) && <Lozenge isBold>Predominant</Lozenge>}
                  {profile.aboveAverage.includes(color) && <Lozenge>Above average</Lozenge>}
                </div>
              ))}
            </div>
          </section>

          <ProfileBasis profile={profile} />
        </div>

        <div className="detail-column">
          <section className="card">
            <Heading size="small">How to communicate with {profile.displayName}</Heading>
            {profile.guidance.length === 0 ? (
              <p className="muted">
                {profile.scores
                  ? 'Every style is at the average, so there is no predominant one. Write clearly and respectfully, and adjust as you learn how they respond.'
                  : 'Guidance appears once there is a profile.'}
              </p>
            ) : (
              profile.guidance.map((entry) => (
                <div key={entry.color} className="guidance">
                  <h3 className="guidance-title">
                    <span
                      className="style-pill"
                      style={{ background: COLOR_SOFT[entry.color].bar, color: COLOR_SOFT[entry.color].fg }}
                    >
                      {COLOR_META[entry.color].name}
                    </span>
                  </h3>
                  <p className="guidance-summary">
                    <Emphasis text={entry.summary} />
                  </p>
                  <div className="do-dont">
                    <div>
                      <strong className="do-dont-title do-title">
                        <DoDontIcon kind="do" />
                        Do
                      </strong>
                      <ul>
                        {entry.dos.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <strong className="do-dont-title avoid-title">
                        <DoDontIcon kind="avoid" />
                        Avoid
                      </strong>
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

          <section className="card traits-card">
            <Heading size="small">Traits</Heading>
            {COLOR_ORDER.map((color) => (
              <div key={color} className="trait-group">
                {TRAITS_BY_COLOR[color].map((trait) => (
                  <div key={trait} className="trait-bar-row">
                    <span>{TRAIT_LABEL[trait]}</span>
                    <div className="trait-bar" aria-hidden="true">
                      <div
                        className="trait-bar-fill"
                        style={{ width: `${(profile.traits[trait] / MAX_TRAIT_POINTS) * 100}%`, background: COLOR_SOFT[color].bar }}
                      />
                    </div>
                    <span className="trait-value">{profile.traits[trait]}</span>
                  </div>
                ))}
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}

/** Asks before a profile changes mode, saying plainly what stops and what is kept. */
function ModeDialog({
  profile,
  target,
  onCancel,
  onConfirm,
}: {
  profile: ProfileDetailDto;
  target: ProfileMode;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const manual = target === 'MANUAL';
  const texts = textsLabel(profile.textsAnalysed);
  return (
    <Modal onClose={onCancel} width="medium" label={manual ? 'Switch to manual mode' : 'Switch to automatic mode'}>
      <ModalHeader>
        <ModalTitle>{manual ? 'Switch to manual mode?' : 'Switch to automatic mode?'}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        {manual ? (
          <>
            <p>
              <strong>Automatic analysis will be turned off for {profile.displayName}.</strong> Bridge stops reading
              their texts and never changes their profile on its own: you set the traits by hand.
            </p>
            {profile.textsAnalysed > 0 && (
              <p>
                The {texts} analysed so far are kept aside, not used. If you switch back to automatic they count again
                and are not analysed twice.
              </p>
            )}
            {profile.state !== 'NO_DATA' && <p>The current traits stay as the starting point for your adjustments.</p>}
          </>
        ) : (
          <>
            <p>
              <strong>Automatic analysis will be turned on again for {profile.displayName}.</strong> The traits set by
              hand are replaced by what the analysis shows.
            </p>
            {profile.automaticKept ? (
              <p>
                The {texts} analysed before are used again, and only texts not analysed yet are read in the next run.
              </p>
            ) : (
              <p>
                {profile.textsAnalysed > 0
                  ? 'The earlier analysis of this profile was not kept, so it starts empty and their texts are read again in the next run.'
                  : 'Their texts are read in the next analysis run.'}
              </p>
            )}
          </>
        )}
        <p className="muted small">The change is recorded in the history with your name.</p>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onCancel}>
          Cancel
        </Button>
        <Button appearance="primary" onClick={onConfirm}>
          {manual ? 'Switch to manual mode' : 'Switch to automatic mode'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

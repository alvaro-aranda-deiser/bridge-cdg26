import type { ProfileDetailDto, TraitKey, TraitScoresDto } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Range from '@atlaskit/range';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { view } from '@forge/bridge';
import { useEffect, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';
import {
  COLOR_META,
  COLOR_ORDER,
  MAX_TRAIT_POINTS,
  MIN_TRAIT_POINTS,
  TOTAL_POINTS,
  TRAIT_LABEL,
  TRAITS_BY_COLOR,
  balancedTraits,
} from './disc-meta';
import { AssessmentWizard } from './AssessmentWizard';
import { DiscWheel } from './DiscWheel';

type Load = { status: 'loading' } | { status: 'ready'; profile: ProfileDetailDto } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

const ALL_TRAITS: readonly TraitKey[] = COLOR_ORDER.flatMap((color) => TRAITS_BY_COLOR[color]);

function totalOf(traits: TraitScoresDto): number {
  return ALL_TRAITS.reduce((sum, trait) => sum + traits[trait], 0);
}

/**
 * Profile editor. Everybody shares the same points among the twelve traits, so the sliders do not rebalance each
 * other: the editor says how many points are left or over, and saving stays off until they add up exactly.
 */
export function ProfileDialog({
  api,
  accountId,
  onClose,
  onChanged,
}: {
  api: ProfileApi;
  accountId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  if (accountId === null) return null;
  return <ProfileDialogContent api={api} accountId={accountId} onClose={onClose} onChanged={onChanged} />;
}

function ProfileDialogContent({
  api,
  accountId,
  onClose,
  onChanged,
}: {
  api: ProfileApi;
  accountId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [draft, setDraft] = useState<TraitScoresDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [fromTest, setFromTest] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);

  useEffect(() => {
    void view.getContext().then((context) => setViewerId((context as { accountId?: string }).accountId ?? null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getProfile(accountId)
      .then((profile) => {
        if (cancelled) return;
        setLoad({ status: 'ready', profile });
        // A profile with no data starts in the middle: nothing in particular stands out.
        setDraft(profile.state === 'NO_DATA' ? balancedTraits() : { ...profile.traits });
      })
      .catch((error: unknown) => !cancelled && setLoad({ status: 'error', message: messageOf(error) }));
    return () => {
      cancelled = true;
    };
  }, [api, accountId]);

  const save = () => {
    if (!draft) return;
    if (profile && !changed) {
      onClose();
      return;
    }
    const left = TOTAL_POINTS - totalOf(draft);
    if (left !== 0) {
      setSaveError(
        left > 0
          ? `${left} ${left === 1 ? 'point is' : 'points are'} still to assign: the traits must add up to ${TOTAL_POINTS}.`
          : `${-left} ${-left === 1 ? 'point is' : 'points are'} over: the traits must add up to ${TOTAL_POINTS}.`,
      );
      return;
    }
    setSaving(true);
    setSaveError(null);
    api
      .setTraits({ accountId, traits: draft })
      .then(() => {
        onChanged();
        onClose();
      })
      .catch((error: unknown) => {
        setSaveError(messageOf(error));
        setSaving(false);
      });
  };

  const profile = load.status === 'ready' ? load.profile : null;
  const total = draft ? totalOf(draft) : 0;
  const left = TOTAL_POINTS - total;
  const changed = profile && draft ? profile.state === 'NO_DATA' || ALL_TRAITS.some((trait) => draft[trait] !== profile.traits[trait]) : false;

  return (
    <Modal onClose={onClose} width="large" label="Edit DISC profile">
      <ModalHeader>
        <ModalTitle>{testing && profile ? profile.displayName : 'Adjust communication traits'}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="modal-content">
        {load.status === 'loading' && (
          <div className="dialog-loading">
            <Spinner size="large" label="Loading profile" />
          </div>
        )}
        {load.status === 'error' && (
          <SectionMessage appearance="error" title="Could not load the profile">
            <p>{load.message}</p>
          </SectionMessage>
        )}
        {profile && draft && testing && (
          <AssessmentWizard
            api={api}
            accountId={accountId}
            subjectName={profile.displayName}
            isSelf={viewerId === accountId}
            onCancel={() => setTesting(false)}
            onDone={(traits) => {
              setDraft(traits);
              setFromTest(true);
              setTesting(false);
            }}
          />
        )}
        {profile && draft && !testing && (
          <>
            <p className="page-intro">Move each trait to describe how this person communicates.</p>
            <div className={`test-callout${fromTest ? ' test-callout-done' : ''}`}>
              <p className="test-callout-text">
                {fromTest ? (
                  <>
                    <strong>Result of the test:</strong> the sliders now show what the answers suggest. Adjust anything
                    that does not feel right, then save.
                  </>
                ) : (
                  <>
                    <strong>Not sure where to start?</strong> Take a short <strong>test</strong> and Bridge sets the
                    traits for you.
                  </>
                )}
              </p>
              <Button appearance={fromTest ? 'default' : 'primary'} onClick={() => setTesting(true)}>
                {fromTest ? 'Take the test again' : 'Take the test'}
              </Button>
            </div>
            <div className={`points-bar ${left === 0 ? 'points-ok' : 'points-off'}`} role="status" aria-live="polite">
              <strong>
                {total} of {TOTAL_POINTS} points
              </strong>
              <span>
                {left === 0
                  ? 'All points assigned. You can save.'
                  : left > 0
                    ? `${left} ${left === 1 ? 'point' : 'points'} left to assign.`
                    : `${-left} ${-left === 1 ? 'point' : 'points'} over: take some away.`}
              </span>
            </div>
            {saveError && (
              <div className="banner">
                <SectionMessage appearance="error" title="Could not save the profile">
                  <p>{saveError}</p>
                </SectionMessage>
              </div>
            )}
            <div className="profile-grid">
              <div>
                <h3 className="card-title">DISC profile</h3>
                <div className="wheel">
                  <DiscWheel traits={draft} label={`DISC profile wheel for ${profile.displayName}`} showAverage={false} />
                </div>
              </div>
              <div>
                <h3 className="card-title">Communication traits</h3>
                {COLOR_ORDER.map((color) => (
                  <section key={color} className="trait-group">
                    <h3 className="trait-group-title">
                      <span className="trait-group-name">
                        <span className="color-dot" style={{ background: COLOR_META[color].hex }} />
                        {COLOR_META[color].name}
                      </span>
                      <span className="trait-group-total">
                        {TRAITS_BY_COLOR[color].reduce((sum, trait) => sum + draft[trait], 0)}
                      </span>
                    </h3>
                    {TRAITS_BY_COLOR[color].map((trait) => (
                      <div key={trait} className="trait-row">
                        <label htmlFor={`trait-${trait}`}>{TRAIT_LABEL[trait]}</label>
                        <Range
                          id={`trait-${trait}`}
                          min={MIN_TRAIT_POINTS}
                          max={MAX_TRAIT_POINTS}
                          step={1}
                          value={draft[trait]}
                          onChange={(next) => setDraft((current) => (current ? { ...current, [trait]: next } : current))}
                        />
                        <span className="trait-value">{draft[trait]}</span>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            </div>
          </>
        )}
        </div>
      </ModalBody>
      {!testing && (
        <ModalFooter>
          <Button appearance="subtle" onClick={onClose}>
            Cancel
          </Button>
          <Button appearance="primary" isDisabled={!draft} isLoading={saving} onClick={save}>
            Save profile
          </Button>
        </ModalFooter>
      )}
    </Modal>
  );
}

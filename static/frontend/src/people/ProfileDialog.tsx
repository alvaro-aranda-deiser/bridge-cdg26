import type { ProfileDetailDto, TraitKey } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Range from '@atlaskit/range';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';
import { COLOR_META, COLOR_ORDER, TRAIT_LABEL, TRAITS_BY_COLOR } from './disc-meta';
import { DiscWheel } from './DiscWheel';

type Load = { status: 'loading' } | { status: 'ready'; profile: ProfileDetailDto } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Profile editor: manual trait sliders (0–10) saved on release; the wheel and history come back from the server. */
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
  const [draft, setDraft] = useState<Partial<Record<TraitKey, number>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getProfile(accountId)
      .then((profile) => !cancelled && setLoad({ status: 'ready', profile }))
      .catch((error: unknown) => !cancelled && setLoad({ status: 'error', message: messageOf(error) }));
    return () => {
      cancelled = true;
    };
  }, [api, accountId]);

  const clearDraft = (trait: TraitKey) => setDraft((current) => ({ ...current, [trait]: undefined }));

  const commit = (trait: TraitKey, current: number) => {
    const next = draft[trait];
    if (next === undefined || next === current) return;
    setSaveError(null);
    api
      .setTrait({ accountId, trait, value: next })
      .then((profile) => {
        setLoad({ status: 'ready', profile });
        clearDraft(trait);
        onChanged();
      })
      .catch((error: unknown) => {
        clearDraft(trait);
        setSaveError(messageOf(error));
      });
  };

  return (
    <Modal onClose={onClose} width="large" label="Edit DISC profile">
      <ModalHeader>
        <ModalTitle>{load.status === 'ready' ? load.profile.displayName : 'DISC profile'}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        {load.status === 'loading' && <Spinner label="Loading profile" />}
        {load.status === 'error' && (
          <SectionMessage appearance="error" title="Could not load the profile">
            <p>{load.message}</p>
          </SectionMessage>
        )}
        {load.status === 'ready' && (
          <>
            <p className="page-intro">
              Adjust the traits by hand. Bridge uses them to tailor how others should write to this person; it never
              ranks or scores people.
            </p>
            {saveError && (
              <div className="banner">
                <SectionMessage appearance="error" title="Could not save the change">
                  <p>{saveError}</p>
                </SectionMessage>
              </div>
            )}
            <div className="profile-grid">
              <div className="wheel">
                <DiscWheel
                  traits={load.profile.scores ? load.profile.traits : null}
                  label={`DISC profile wheel for ${load.profile.displayName}`}
                />
              </div>
              <div>
                {COLOR_ORDER.map((color) => (
                  <section key={color} className="trait-group">
                    <h3 className="trait-group-title">
                      <span className="color-dot" style={{ background: COLOR_META[color].hex }} />
                      {COLOR_META[color].name}
                    </h3>
                    {TRAITS_BY_COLOR[color].map((trait) => {
                      const saved = load.profile.traits[trait];
                      const value = draft[trait] ?? saved;
                      return (
                        <div key={trait} className="trait-row">
                          <label htmlFor={`trait-${trait}`}>{TRAIT_LABEL[trait]}</label>
                          <Range
                            id={`trait-${trait}`}
                            min={0}
                            max={10}
                            step={1}
                            value={value}
                            onChange={(next) => setDraft((current) => ({ ...current, [trait]: next }))}
                            onMouseUp={() => commit(trait, saved)}
                            onKeyUp={() => commit(trait, saved)}
                          />
                          <span className="trait-value">{value}</span>
                        </div>
                      );
                    })}
                  </section>
                ))}
              </div>
            </div>
            <section className="history">
              <Heading size="small">History</Heading>
              {load.profile.history.length === 0 ? (
                <p className="muted">No changes yet.</p>
              ) : (
                <ul>
                  {load.profile.history.map((change) => (
                    <li key={`${change.at}-${change.trait}`}>
                      {new Date(change.at).toLocaleString()} · {TRAIT_LABEL[change.trait]} {change.from} → {change.to} (
                      {change.author.type === 'ai' ? 'automatic analysis' : 'manual'})
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <Button appearance="primary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
}

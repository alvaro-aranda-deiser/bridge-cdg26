import type { ProfileDetailDto, TraitKey } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import Drawer from '@atlaskit/drawer';
import Heading from '@atlaskit/heading';
import { Box, Inline, Stack, Text } from '@atlaskit/primitives';
import Range from '@atlaskit/range';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useState } from 'react';
import { getProfile, setTrait } from '../api/profile-api';
import { COLOR_META, COLOR_ORDER, TRAIT_LABEL, TRAITS_BY_COLOR } from './disc-meta';
import { DiscWheel } from './DiscWheel';

type Load = { status: 'loading' } | { status: 'ready'; profile: ProfileDetailDto } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Edit drawer: manual trait sliders (0–10), saved on release, with the wheel and history updating from the server. */
export function ProfileDrawer({
  accountId,
  onClose,
  onChanged,
}: {
  accountId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [draft, setDraft] = useState<Partial<Record<TraitKey, number>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    setLoad({ status: 'loading' });
    setDraft({});
    setSaveError(null);
    getProfile(accountId)
      .then((profile) => !cancelled && setLoad({ status: 'ready', profile }))
      .catch((error: unknown) => !cancelled && setLoad({ status: 'error', message: messageOf(error) }));
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const save = (trait: TraitKey, value: number) => {
    if (!accountId) return;
    setSaveError(null);
    setTrait({ accountId, trait, value })
      .then((profile) => {
        setLoad({ status: 'ready', profile });
        setDraft((current) => ({ ...current, [trait]: undefined }));
        onChanged();
      })
      .catch((error: unknown) => {
        setDraft((current) => ({ ...current, [trait]: undefined }));
        setSaveError(messageOf(error));
      });
  };

  return (
    <Drawer isOpen={accountId !== null} onClose={onClose} width="wide" label="Edit DISC profile">
      <Box padding="space.300">
        {load.status === 'loading' && <Spinner label="Loading profile" />}
        {load.status === 'error' && (
          <SectionMessage appearance="error" title="Could not load the profile">
            <Text>{load.message}</Text>
          </SectionMessage>
        )}
        {load.status === 'ready' && (
          <Stack space="space.300">
            <Heading size="large">{load.profile.displayName}</Heading>
            <Text>
              Adjust the traits by hand. Bridge uses them to tailor how others should write to this person; it never
              ranks or scores people.
            </Text>
            {saveError && (
              <SectionMessage appearance="error" title="Could not save the change">
                <Text>{saveError}</Text>
              </SectionMessage>
            )}
            <Inline space="space.300" alignBlock="start">
              <DiscWheel scores={load.profile.scores} />
              <Stack space="space.200">
                {COLOR_ORDER.map((color) => (
                  <Stack key={color} space="space.050">
                    <Text weight="bold">
                      {COLOR_META[color].name} ({color})
                    </Text>
                    {TRAITS_BY_COLOR[color].map((trait) => {
                      const value = draft[trait] ?? load.profile.traits[trait];
                      return (
                        <Inline key={trait} space="space.100" alignBlock="center">
                          <Box style={{ width: 140 }}>
                            <label htmlFor={`trait-${trait}`}>{TRAIT_LABEL[trait]}</label>
                          </Box>
                          <Range
                            id={`trait-${trait}`}
                            min={0}
                            max={10}
                            step={1}
                            value={value}
                            onChange={(next) => setDraft((current) => ({ ...current, [trait]: next }))}
                            onMouseUp={() => {
                              const next = draft[trait];
                              if (next !== undefined && next !== load.profile.traits[trait]) save(trait, next);
                            }}
                            onKeyUp={() => {
                              const next = draft[trait];
                              if (next !== undefined && next !== load.profile.traits[trait]) save(trait, next);
                            }}
                          />
                          <Text>{value}</Text>
                        </Inline>
                      );
                    })}
                  </Stack>
                ))}
              </Stack>
            </Inline>
            <Stack space="space.100">
              <Heading size="small">History</Heading>
              {load.profile.history.length === 0 && <Text>No changes yet.</Text>}
              {load.profile.history.map((change) => (
                <Text key={`${change.at}-${change.trait}`}>
                  {new Date(change.at).toLocaleString()} · {TRAIT_LABEL[change.trait]} {change.from} → {change.to} (
                  {change.author.type === 'ai' ? 'automatic analysis' : 'manual'})
                </Text>
              ))}
            </Stack>
            <Inline>
              <Button onClick={onClose}>Close</Button>
            </Inline>
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}

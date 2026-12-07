import type { DiscColor, PersonRowDto } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import Toggle from '@atlaskit/toggle';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';
import { COLOR_META, COLOR_ORDER } from './disc-meta';
import { PeopleTable } from './PeopleTable';
import { ProfileView } from './ProfileView';

/** A list of people (Jira users or JSM customers) with their DISC profile; click a row for the detail. */
export function PeopleScreen({
  api,
  title,
  intro,
  emptyHint,
  backLabel,
  canEdit,
}: {
  api: ProfileApi;
  title: string;
  intro: string;
  emptyHint: string;
  backLabel: string;
  /** Whether the caller may change this person's profile. The backend decides again on every change. */
  canEdit: (accountId: string) => boolean;
}) {
  const [people, setPeople] = useState<PersonRowDto[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [color, setColor] = useState<DiscColor | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [onlyProfiled, setOnlyProfiled] = useState(false);

  const refresh = useCallback(() => {
    api
      .listPeople()
      .then((rows) => {
        setPeople(rows);
        setError(null);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'))
      .finally(() => setLoading(false));
  }, [api]);

  useEffect(refresh, [refresh]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people.filter(
      (person) =>
        (needle === '' || person.displayName.toLowerCase().includes(needle)) &&
        (color === null || person.predominant.includes(color)) &&
        (!onlyProfiled || person.state !== 'NO_DATA' || person.textsAnalysed > 0),
    );
  }, [people, query, color, onlyProfiled]);

  if (selected !== null) {
    return (
      <ProfileView
        api={api}
        accountId={selected}
        backLabel={backLabel}
        canEdit={canEdit(selected)}
        onBack={() => setSelected(null)}
        onChanged={refresh}
      />
    );
  }

  return (
    <>
      <div className="page-head">
        <h2 className="page-title">{title}</h2>
        <p className="page-intro">{intro}</p>
      </div>
      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not load the list">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}
      <div className="toolbar">
        <div className="toolbar-search">
          <Textfield
            placeholder="Search people"
            aria-label="Search people"
            elemBeforeInput={
              <span className="search-icon">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <line x1="11" y1="11" x2="14.5" y2="14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </span>
            }
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <div className="filters" role="group" aria-label="Filter by predominant style">
          <span className="muted small">Predominant style:</span>
          <Button isSelected={color === null} onClick={() => setColor(null)}>
            All
          </Button>
          {COLOR_ORDER.map((option) => (
            <Button key={option} isSelected={color === option} onClick={() => setColor(color === option ? null : option)}>
              {COLOR_META[option].name}
            </Button>
          ))}
        </div>
        <label className="only-profiled" htmlFor="only-profiled">
          <Toggle
            id="only-profiled"
            isChecked={onlyProfiled}
            onChange={(event) => setOnlyProfiled(event.currentTarget.checked)}
          />
          <span className="muted small">Only people with a profile</span>
        </label>
      </div>
      <div className="table-card">
        <PeopleTable people={visible} isLoading={isLoading} emptyHint={emptyHint} onSelect={setSelected} />
      </div>
      <p className="muted small footnote">
        Bridge advises how to communicate with each person; it never ranks or scores people. Confidence of automatic
        profiles: Low while there are only a few texts, Medium from 3 texts, High from 10. Manual profiles show Manual
        instead.
      </p>
    </>
  );
}

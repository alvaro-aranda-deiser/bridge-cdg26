import type { DiscColor, PersonRowDto } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listPeople } from './api/profile-api';
import { COLOR_META, COLOR_ORDER } from './people/disc-meta';
import { PeopleTable } from './people/PeopleTable';
import { ProfileView } from './people/ProfileView';

/** People screen: everyone in the site with their DISC profile; click a row to adjust it. */
export function App() {
  const [people, setPeople] = useState<PersonRowDto[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [color, setColor] = useState<DiscColor | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listPeople()
      .then((rows) => {
        setPeople(rows);
        setError(null);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unknown error'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(refresh, [refresh]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people.filter(
      (person) =>
        (needle === '' || person.displayName.toLowerCase().includes(needle)) &&
        (color === null || person.predominant.includes(color)),
    );
  }, [people, query, color]);

  if (selected !== null) {
    return <ProfileView accountId={selected} onBack={() => setSelected(null)} onChanged={refresh} />;
  }

  return (
    <main className="page">
      <Heading size="xlarge">People</Heading>
      <p className="page-intro">Each person&apos;s DISC profile, so every message can be adapted to who reads it.</p>
      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not load people">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}
      <div className="toolbar">
        <div className="toolbar-search">
          <Textfield
            placeholder="Search people"
            aria-label="Search people"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <Button isSelected={color === null} onClick={() => setColor(null)}>
          All
        </Button>
        {COLOR_ORDER.map((option) => (
          <Button key={option} isSelected={color === option} onClick={() => setColor(color === option ? null : option)}>
            {COLOR_META[option].name}
          </Button>
        ))}
      </div>
      <PeopleTable people={visible} isLoading={isLoading} onSelect={setSelected} />
    </main>
  );
}

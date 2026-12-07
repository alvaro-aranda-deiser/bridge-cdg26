import type { GroupDto } from '@contracts/access/access-policy';
import Button from '@atlaskit/button/new';
import Textfield from '@atlaskit/textfield';
import { useEffect, useState } from 'react';
import { searchGroups } from '../api/access-api';

const DEBOUNCE_MS = 300;

/** The groups chosen for one role, with a search to add more. Changes are reported up; saving is the parent's job. */
export function GroupPicker({
  id,
  label,
  groups,
  busy,
  onChange,
}: {
  id: string;
  label: string;
  groups: GroupDto[];
  busy: boolean;
  onChange: (groups: GroupDto[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<GroupDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const text = query.trim();
    if (text === '') {
      setFound([]);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(() => {
      searchGroups(text)
        .then((result) => {
          if (!current) return;
          setFound(result);
          setError(null);
        })
        .catch((cause: unknown) => {
          if (current) setError(cause instanceof Error ? cause.message : 'Unknown error');
        });
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  const chosen = new Set(groups.map((group) => group.id));
  const candidates = found.filter((group) => !chosen.has(group.id));

  return (
    <div className="group-picker">
      {groups.length === 0 ? (
        <p className="muted small">No groups yet.</p>
      ) : (
        <ul className="group-chips" aria-label={`${label} groups`}>
          {groups.map((group) => (
            <li key={group.id} className="group-chip">
              <span>{group.name}</span>
              <button
                type="button"
                className="group-chip-remove"
                aria-label={`Remove ${group.name} from ${label}`}
                disabled={busy}
                onClick={() => onChange(groups.filter((other) => other.id !== group.id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <Textfield
        id={id}
        aria-label={`Search Jira groups to add to ${label}`}
        placeholder="Search Jira groups to add"
        value={query}
        isDisabled={busy}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {error && <p className="muted small">Could not search groups: {error}</p>}
      {query.trim() !== '' && !error && candidates.length === 0 && <p className="muted small">No other groups match.</p>}
      {candidates.length > 0 && (
        <ul className="group-results">
          {candidates.map((group) => (
            <li key={group.id} className="group-result">
              <span>{group.name}</span>
              <Button
                isDisabled={busy}
                onClick={() => {
                  onChange([...groups, group]);
                  setQuery('');
                }}
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

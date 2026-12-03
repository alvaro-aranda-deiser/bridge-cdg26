import type { DiscColor, PersonRowDto } from '@contracts/profile/profile';
import Avatar from '@atlaskit/avatar';
import DynamicTable from '@atlaskit/dynamic-table';
import Lozenge from '@atlaskit/lozenge';
import { Inline } from '@atlaskit/primitives';
import { COLOR_META, COLOR_ORDER, STATE_META } from './disc-meta';

const HEAD = {
  cells: [
    { key: 'name', content: 'Person', isSortable: true },
    { key: 'state', content: 'Profile' },
    { key: 'profile', content: 'DISC' },
    { key: 'texts', content: 'Texts read', isSortable: true },
  ],
};

function ColorLozenges({ person }: { person: PersonRowDto }) {
  if (!person.scores) return <span>–</span>;
  const { scores } = person;
  return (
    <Inline space="space.050">
      {COLOR_ORDER.map((color: DiscColor) => (
        <Lozenge key={color} isBold={person.predominant.includes(color)}>
          {`${color} ${scores[color]}`}
        </Lozenge>
      ))}
    </Inline>
  );
}

export function PeopleTable({
  people,
  isLoading,
  onSelect,
}: {
  people: PersonRowDto[];
  isLoading: boolean;
  onSelect: (accountId: string) => void;
}) {
  const rows = people.map((person) => ({
    key: person.accountId,
    onClick: () => onSelect(person.accountId),
    cells: [
      {
        key: person.displayName.toLowerCase(),
        content: (
          <Inline space="space.100" alignBlock="center">
            <Avatar name={person.displayName} src={person.avatarUrl} size="small" />
            <span>{person.displayName}</span>
          </Inline>
        ),
      },
      {
        content: (
          <Lozenge appearance={STATE_META[person.state].appearance}>{STATE_META[person.state].label}</Lozenge>
        ),
      },
      {
        content:
          person.predominant.length > 0 ? (
            <span title={person.predominant.map((c) => COLOR_META[c].name).join(' / ')}>
              <ColorLozenges person={person} />
            </span>
          ) : (
            <ColorLozenges person={person} />
          ),
      },
      { key: person.textsRead, content: person.textsRead },
    ],
  }));

  return (
    <DynamicTable
      head={HEAD}
      rows={rows}
      rowsPerPage={15}
      defaultSortKey="name"
      defaultSortOrder="ASC"
      isLoading={isLoading}
      emptyView={<span>No people match your filters.</span>}
      label="People"
    />
  );
}

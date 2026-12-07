import type { DiscColor, PersonRowDto } from '@contracts/profile/profile';
import Avatar from '@atlaskit/avatar';
import DynamicTable from '@atlaskit/dynamic-table';
import { ColorChip } from './ColorChip';
import { ConfidenceMeter } from './ConfidenceMeter';
import { COLOR_META, COLOR_ORDER, COLOR_SOFT, confidenceOf, basisLine } from './disc-meta';

const HEAD = {
  cells: [
    { key: 'name', content: 'Person', isSortable: true, width: 22 },
    { key: 'predominant', content: 'Predominant', width: 18 },
    ...COLOR_ORDER.map((color) => ({
      key: color,
      content: COLOR_META[color].name,
      isSortable: true,
      width: 11,
    })),
    { key: 'confidence', content: 'Confidence', isSortable: true, width: 18 },
  ],
};

function ScoreBar({ person, color }: { person: PersonRowDto; color: DiscColor }) {
  if (!person.scores) return <span className="muted">–</span>;
  const score = person.scores[color];
  return (
    <div className="score-bar">
      <span className="score-bar-value">{score}</span>
      <div className="score-bar-track">
        <div className="score-bar-fill" style={{ width: `${score}%`, background: COLOR_SOFT[color].bar }} />
      </div>
    </div>
  );
}

export function PeopleTable({
  people,
  isLoading,
  emptyHint,
  onSelect,
}: {
  people: PersonRowDto[];
  isLoading: boolean;
  emptyHint: string;
  onSelect: (accountId: string) => void;
}) {
  const rows = people.map((person) => {
    const confidence = confidenceOf(person);
    return {
      key: person.accountId,
      onClick: () => onSelect(person.accountId),
      cells: [
        {
          key: person.displayName.toLowerCase(),
          content: (
            <div className="person-cell">
              <Avatar name={person.displayName} src={person.avatarUrl} size="small" />
              <span className="person-name">{person.displayName}</span>
            </div>
          ),
        },
        {
          content:
            person.state === 'NO_DATA' ? (
              <span className="muted">No data yet</span>
            ) : person.predominant.length === 0 ? (
              <span className="muted">Balanced: no predominant style</span>
            ) : (
              <div>
                <div className="chips">
                  {person.predominant.map((color) => (
                    <ColorChip key={color} color={color} />
                  ))}
                </div>
                {person.aboveAverage.length > 0 && (
                  <div className="above-average muted small">
                    Above average:{' '}
                    {person.aboveAverage.map((color) => (
                      <ColorChip key={color} color={color} />
                    ))}
                  </div>
                )}
              </div>
            ),
        },
        ...COLOR_ORDER.map((color) => ({
          key: person.scores ? person.scores[color] : -1,
          content: <ScoreBar person={person} color={color} />,
        })),
        {
          key: confidence.level * 1000 + person.textsRead,
          content: (
            <div className="confidence-cell">
              <ConfidenceMeter confidence={confidence} />
              <span className="muted small">{basisLine(person)}</span>
            </div>
          ),
        },
      ],
    };
  });

  return (
    <DynamicTable
      head={HEAD}
      rows={rows}
      rowsPerPage={15}
      defaultSortKey="name"
      defaultSortOrder="ASC"
      isLoading={isLoading}
      emptyView={<span>{emptyHint}</span>}
      label="People"
    />
  );
}

import Button, { IconButton } from '@atlaskit/button/new';
import * as questionCircle from '@atlaskit/icon/core/question-circle';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import type { DiscColor } from '@contracts/profile/profile';
import { COLOR_META, COLOR_SOFT, COMMUNICATION_TIP } from './disc-meta';

/**
 * The icon file is CommonJS: depending on the bundler its default import is the component or the module object,
 * so take whichever holds the component.
 */
type IconComponent = typeof import('@atlaskit/icon/core/question-circle').default;
const iconDefault: unknown = (questionCircle as unknown as { default: unknown }).default;
const QuestionCircleIcon: IconComponent =
  typeof iconDefault === 'function' ? (iconDefault as IconComponent) : (iconDefault as { default: IconComponent }).default;

/**
 * Where each style sits: left or right is how outgoing and fast-paced, top or bottom is tasks or people.
 * Row 1 of the map holds the column labels and column 1 the row labels, so tiles start at 2.
 */
const GRID: readonly { color: DiscColor; column: number; row: number }[] = [
  { color: 'C', column: 2, row: 2 },
  { color: 'D', column: 3, row: 2 },
  { color: 'S', column: 2, row: 3 },
  { color: 'I', column: 3, row: 3 },
];

function Tile({ color, column, row }: { color: DiscColor; column: number; row: number }) {
  const meta = COLOR_META[color];
  const soft = COLOR_SOFT[color];
  return (
    <div
      className="disc-tile"
      style={{ background: soft.bg, color: soft.fg, borderColor: soft.bar, gridColumn: column, gridRow: row }}
    >
      <div className="disc-tile-head">
        <span className="disc-tile-letter" style={{ background: meta.hex }} aria-hidden="true">
          {color}
        </span>
        <strong>{meta.name}</strong>
      </div>
      <p className="disc-tile-text">{meta.summary}</p>
      <p className="disc-tile-tip">
        <span className="disc-tile-tip-label">When communicating with them:</span> {COMMUNICATION_TIP[color]}
      </p>
    </div>
  );
}

/** The guide itself: the model in a line, the four styles on a map, and an honest note on its limits. */
function DiscGuide() {
  return (
    <div className="modal-content">
      <p className="disc-intro">
        DISC is a simple model of <strong>communication style</strong>: how outgoing someone is, and whether they focus
        more on tasks or on people.
        <br />
        Everyone has a bit of all four. Bridge shows the four for each person; the highest is their predominant style.
      </p>
      <div className="disc-map">
        <div className="disc-axis disc-axis-col1">Reserved and steady</div>
        <div className="disc-axis disc-axis-col2">Outgoing and fast-paced</div>
        <div className="disc-axis disc-axis-row1">Task-focused</div>
        <div className="disc-axis disc-axis-row2">People-focused</div>
        {GRID.map((cell) => (
          <Tile key={cell.color} {...cell} />
        ))}
      </div>
      <p className="muted disc-note">
        DISC describes how people prefer to communicate. It's not a personality test and is never used to hire or
        evaluate anyone.
      </p>
    </div>
  );
}

/** Info button beside the tagline: opens "What is DISC?" in a modal so the screen underneath stays as it is. */
export function DiscInfoButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        appearance="subtle"
        spacing="compact"
        icon={QuestionCircleIcon}
        label="What is DISC?"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {open && (
        <Modal onClose={() => setOpen(false)} width="large" label="What is DISC?">
          <ModalHeader>
            <ModalTitle>What is DISC?</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <DiscGuide />
          </ModalBody>
          <ModalFooter>
            <Button appearance="primary" onClick={() => setOpen(false)}>
              Got it
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </>
  );
}

import Button from '@atlaskit/button/new';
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
 * Column 1 of the map holds the vertical labels and row 1 the horizontal ones, so tiles start at 2.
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
    <>
      <p className="settings-text">
        DISC is a simple, widely used model of <strong>communication style</strong>. It looks at how outgoing and
        fast-paced someone tends to be, and whether they focus more on tasks or on people. Nobody is a single colour:
        Bridge shows all four for each person. The highest is their predominant style, and the others over the average are marked above average. A profile at the average everywhere has no predominant style.
      </p>
      <div className="disc-map">
        <div className="disc-axis disc-axis-x disc-axis-col1 muted small">Reserved and steady</div>
        <div className="disc-axis disc-axis-x disc-axis-col2 muted small">Outgoing and fast-paced</div>
        <div className="disc-axis disc-axis-y disc-axis-row1 muted small">Task-focused</div>
        <div className="disc-axis disc-axis-y disc-axis-row2 muted small">People-focused</div>
        {GRID.map((cell) => (
          <Tile key={cell.color} {...cell} />
        ))}
      </div>
      <p className="muted small disc-note">
        DISC describes how people prefer to communicate. It is not a scientific measure of personality and it is not
        meant for hiring or evaluating anyone. Bridge uses it only to help a message land.
      </p>
    </>
  );
}

/** "What is DISC?" in the page header: opens the guide in a modal so the screen underneath stays as it is. */
export function DiscGuideButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        appearance="subtle"
        iconBefore={QuestionCircleIcon}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        What is DISC?
      </Button>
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
              Close
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </>
  );
}

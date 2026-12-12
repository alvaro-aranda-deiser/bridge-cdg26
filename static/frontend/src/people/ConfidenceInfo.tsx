import Button, { IconButton } from '@atlaskit/button/new';
import * as informationCircle from '@atlaskit/icon/core/information-circle';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import { ConfidenceMeter } from './ConfidenceMeter';

/**
 * The icon file is CommonJS: depending on the bundler its default import is the component or the module object,
 * so take whichever holds the component.
 */
type IconComponent = typeof import('@atlaskit/icon/core/information-circle').default;
const iconDefault: unknown = (informationCircle as unknown as { default: unknown }).default;
const InformationIcon: IconComponent =
  typeof iconDefault === 'function' ? (iconDefault as IconComponent) : (iconDefault as { default: IconComponent }).default;

const LEVELS = [
  { confidence: { level: 3, label: 'High' }, text: '10 or more points. The profile is stable and Bridge trusts it.' },
  { confidence: { level: 2, label: 'Medium' }, text: '3 to 9 points. Bridge is still learning: the profile can change.' },
  { confidence: { level: 1, label: 'Low' }, text: 'Fewer than 3 points. Too little to build a profile yet.' },
] as const;

const SOURCES = [
  { name: 'Jira comments', weight: '1 point', note: 'Work items and Service Management requests.' },
  { name: 'Confluence page, only its author edited it', weight: '½ point', note: 'Half the points of a comment.' },
  { name: 'Confluence page, others edited it too', weight: '¼ point', note: 'Their words are mixed in, so it adds fewer points.' },
  { name: 'Loom video transcript', weight: '1 point', note: 'What the person says in a video they recorded, as natural as a comment.' },
] as const;

/** The data reliability rules, as the user sees them next to the column they explain. */
function ConfidenceGuide() {
  return (
    <div className="modal-content">
      <p className="settings-text">
        Data reliability says how much text an <strong>automatic</strong> profile rests on. Every text Bridge reads
        adds points, and the total sets the level. It measures the profile, never the person.
      </p>
      <ul className="confidence-levels">
        {LEVELS.map((level) => (
          <li key={level.confidence.label}>
            <ConfidenceMeter confidence={level.confidence} />
            <span>{level.text}</span>
          </li>
        ))}
      </ul>
      <h3 className="confidence-subtitle">Not every text counts the same</h3>
      <p className="settings-text">
        A comment adds 1 point and other sources add less, because they say less about how someone writes to others.
      </p>
      <table className="confidence-weights">
        <tbody>
          {SOURCES.map((source) => (
            <tr key={source.name}>
              <th scope="row">{source.name}</th>
              <td className="confidence-weight">{source.weight}</td>
              <td className="muted">{source.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted disc-note-text">
        A manual profile is not measured: it shows Manual and is as good as what someone set. With no text yet, the
        column says No data.
      </p>
    </div>
  );
}

/** An info icon for the Data reliability column header: opens the rules in a modal, like the DISC guide does. */
export function ConfidenceInfoButton() {
  const [open, setOpen] = useState(false);

  return (
    // The header cell sorts on click: opening the guide must not also sort the table.
    <span
      className="head-info"
      role="presentation"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <IconButton
        appearance="subtle"
        spacing="compact"
        aria-haspopup="dialog"
        label="How data reliability is calculated"
        icon={InformationIcon}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Modal onClose={() => setOpen(false)} width="medium" label="How data reliability is calculated">
          <ModalHeader>
            <ModalTitle>How data reliability is calculated</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <ConfidenceGuide />
          </ModalBody>
          <ModalFooter>
            <Button appearance="primary" onClick={() => setOpen(false)}>
              Close
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </span>
  );
}

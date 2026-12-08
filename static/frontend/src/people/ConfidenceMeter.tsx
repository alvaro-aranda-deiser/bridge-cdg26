import type { Confidence } from './disc-meta';

const FILL = ['#8590A2', '#8590A2', '#626F86', '#216E4E'];

/** Three-segment meter plus its label, as in the design. A manual profile has nothing to measure, so it shows its label in the same type, without the meter. */
export function ConfidenceMeter({ confidence }: { confidence: Confidence }) {
  if (confidence.manual) {
    return (
      <span className="confidence">
        <strong>{confidence.label}</strong>
      </span>
    );
  }
  return (
    <span className="confidence">
      <span className="meter" aria-hidden="true">
        {[1, 2, 3].map((segment) => (
          <span
            key={segment}
            className="meter-segment"
            style={segment <= confidence.level ? { background: FILL[confidence.level] } : undefined}
          />
        ))}
      </span>
      <strong>{confidence.label}</strong>
    </span>
  );
}

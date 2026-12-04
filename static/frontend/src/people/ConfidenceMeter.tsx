import type { Confidence } from './disc-meta';

const FILL = ['#8590A2', '#8590A2', '#626F86', '#216E4E'];

/** Three-segment meter plus its label, as in the design. */
export function ConfidenceMeter({ confidence }: { confidence: Confidence }) {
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

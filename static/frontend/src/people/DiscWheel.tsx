import type { TraitScoresDto } from '@contracts/profile/profile';
import { COLOR_ORDER, COLOR_SOFT, MAX_TRAIT_POINTS, TRAITS_BY_COLOR } from './disc-meta';

const SIZE = 260;
const VIEW = 360;
const CENTER = VIEW / 2;
const MIN_RADIUS = 24;
const MAX_RADIUS = 136;

/**
 * Same map as "What is DISC?": C top-left, D top-right, S bottom-left, I bottom-right. Start angles of each
 * quadrant (0 = right, y grows downwards); three 30° wedges each, clockwise.
 */
const STARTS = { D: 270, I: 0, S: 90, C: 180 } as const;

const LETTERS = { D: [290, 58], I: [290, 316], S: [60, 316], C: [60, 58] } as const;

function point(radius: number, degrees: number): string {
  const radians = (degrees * Math.PI) / 180;
  return `${(CENTER + radius * Math.cos(radians)).toFixed(1)} ${(CENTER + radius * Math.sin(radians)).toFixed(1)}`;
}

function wedge(radius: number, start: number): string {
  return `M ${CENTER} ${CENTER} L ${point(radius, start)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 1 ${point(radius, start + 30)} Z`;
}

/** Twelve wedges, one per trait, whose radius follows the trait's points (1–33); empty while there is no data. */
export function DiscWheel({
  traits,
  label,
  showAverage = true,
}: {
  traits: TraitScoresDto | null;
  label: string;
  /** The dotted ring and its caption; the editing dialog leaves them out. */
  showAverage?: boolean;
}) {
  return (
    <figure className="wheel-figure">
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${VIEW} ${VIEW}`} role="img" aria-label={label}>
      <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS} fill="var(--ds-surface-sunken, #F7F8F9)" stroke="var(--ds-border, #DFE1E6)" />
      {showAverage && (
        <circle cx={CENTER} cy={CENTER} r={80} fill="none" stroke="var(--ds-border, #DFE1E6)" strokeDasharray="3 4" />
      )}
      {traits &&
        COLOR_ORDER.flatMap((color) =>
          TRAITS_BY_COLOR[color].map((trait, index) => {
            const radius = MIN_RADIUS + ((MAX_RADIUS - MIN_RADIUS) * traits[trait]) / MAX_TRAIT_POINTS;
            return (
              <path
                key={trait}
                d={wedge(radius, STARTS[color] + 30 * index)}
                fill={COLOR_SOFT[color].bar}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            );
          }),
        )}
      <line x1={CENTER} y1={40} x2={CENTER} y2={320} stroke="#FFFFFF" strokeWidth={3} />
      <line x1={40} y1={CENTER} x2={320} y2={CENTER} stroke="#FFFFFF" strokeWidth={3} />
      <circle cx={CENTER} cy={CENTER} r={22} fill="#FFFFFF" />
      {COLOR_ORDER.map((color) => (
        <text
          key={color}
          x={LETTERS[color][0]}
          y={LETTERS[color][1]}
          fontSize={22}
          fontWeight={600}
          fill={COLOR_SOFT[color].fg}
          style={{ fontFamily: 'inherit' }}
        >
          {color}
        </text>
      ))}
    </svg>
    {showAverage && (
    <figcaption className="wheel-legend">
      <svg width="22" height="6" viewBox="0 0 22 6" aria-hidden="true">
        <line x1="1" y1="3" x2="21" y2="3" stroke="#8590A2" strokeWidth="1.5" strokeDasharray="3 4" />
      </svg>
      Dotted ring: the average
    </figcaption>
    )}
    </figure>
  );
}

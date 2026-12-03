import type { ColorScoresDto } from '@contracts/profile/profile';
import { COLOR_META } from './disc-meta';

const SIZE = 220;
const CENTER = SIZE / 2;
const MIN_RADIUS = 18;
const MAX_RADIUS = 100;

/** Quadrants clockwise from top-left: D, I, S, C. Angles in degrees, 0 = right, y grows downwards. */
const QUADRANTS = [
  { color: 'D', start: 180, end: 270 },
  { color: 'I', start: 270, end: 360 },
  { color: 'S', start: 0, end: 90 },
  { color: 'C', start: 90, end: 180 },
] as const;

function point(radius: number, degrees: number): string {
  const radians = (degrees * Math.PI) / 180;
  return `${(CENTER + radius * Math.cos(radians)).toFixed(2)} ${(CENTER + radius * Math.sin(radians)).toFixed(2)}`;
}

function wedge(radius: number, start: number, end: number): string {
  return `M ${CENTER} ${CENTER} L ${point(radius, start)} A ${radius} ${radius} 0 0 1 ${point(radius, end)} Z`;
}

/** Four wedges whose radius follows the colour score; an empty wheel while there is no data. */
export function DiscWheel({ scores }: { scores: ColorScoresDto | null }) {
  return (
    <svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={scores ? 'DISC profile wheel' : 'DISC profile wheel with no data yet'}
    >
      <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS} fill="none" stroke="currentColor" opacity={0.2} />
      <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS / 2} fill="none" stroke="currentColor" opacity={0.12} />
      {scores &&
        QUADRANTS.map(({ color, start, end }) => {
          const radius = MIN_RADIUS + (scores[color] / 100) * (MAX_RADIUS - MIN_RADIUS);
          return <path key={color} d={wedge(radius, start, end)} fill={COLOR_META[color].hex} fillOpacity={0.8} />;
        })}
      {QUADRANTS.map(({ color, start }) => {
        const [x, y] = point(MAX_RADIUS + 10, start + 45).split(' ');
        return (
          <text key={color} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="currentColor">
            {color}
          </text>
        );
      })}
    </svg>
  );
}

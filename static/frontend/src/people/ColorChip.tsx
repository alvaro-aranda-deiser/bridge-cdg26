import type { DiscColor } from '@contracts/profile/profile';
import Lozenge from '@atlaskit/lozenge';
import { COLOR_META } from './disc-meta';

/** Atlaskit's accent colours, the closest to the wheel: red, yellow, green and blue. */
const ACCENT = {
  D: 'accent-red',
  I: 'accent-yellow',
  S: 'accent-green',
  C: 'accent-blue',
} as const;

/** The one lozenge for a DISC style, in the table, the profile and the progress page: Atlaskit's accent Lozenge. */
export function ColorChip({ color }: { color: DiscColor }) {
  return <Lozenge appearance={ACCENT[color]} spacing="spacious">{COLOR_META[color].name}</Lozenge>;
}

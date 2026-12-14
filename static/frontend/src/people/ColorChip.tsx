import type { DiscColor } from '@contracts/profile/profile';
import { COLOR_BOLD, COLOR_META } from './disc-meta';

/** The one lozenge for a DISC style, in the table, the profile and the progress page: bold, with strong contrast. */
export function ColorChip({ color }: { color: DiscColor }) {
  const bold = COLOR_BOLD[color];
  return (
    <span className="color-chip" style={{ background: bold.bg, color: bold.fg }}>
      {COLOR_META[color].name}
    </span>
  );
}

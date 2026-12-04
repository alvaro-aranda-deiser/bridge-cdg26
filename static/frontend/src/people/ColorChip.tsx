import type { DiscColor } from '@contracts/profile/profile';
import { COLOR_META, COLOR_SOFT } from './disc-meta';

/** Soft coloured pill with the colour's full name. */
export function ColorChip({ color }: { color: DiscColor }) {
  const soft = COLOR_SOFT[color];
  return (
    <span className="color-chip" style={{ background: soft.bg, color: soft.fg }}>
      {COLOR_META[color].name}
    </span>
  );
}

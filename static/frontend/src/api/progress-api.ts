import type { ProgressDto } from '@contracts/progress/progress';
import { invoke } from '@forge/bridge';

/** The caller's own progress. There is nothing to pass: the backend decides whose it is. */
export function getMyProgress(): Promise<ProgressDto> {
  return invoke<ProgressDto>('getMyProgress') as Promise<ProgressDto>;
}

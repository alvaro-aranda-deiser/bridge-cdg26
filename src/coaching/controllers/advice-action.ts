import { requirePrincipal, type PrincipalContext } from '../../shared/controllers/guards/require-user';
import { type DiscColor, parseDiscColor } from '../../profile/services/domain/disc';
import { AccessDeniedError, ValidationError } from '../../shared/domain/errors';
import type { CoachingAdvice, CoachingService } from '../services/coaching.service';

export interface AdviceInput {
  receiver?: string;
  colors?: DiscColor[];
}

function parseColors(value: string): DiscColor[] {
  const words = value
    .toLowerCase()
    .split(/[\s,/&+]+|\band\b/)
    .filter((word) => word.length > 0 && word !== 'and');
  if (words.length === 0) throw new ValidationError('colors must name at least one of D, I, S, C');
  return words.map((word) => {
    const color = parseDiscColor(word);
    if (!color) throw new ValidationError(`Unknown colour "${word}": use D, I, S or C`);
    return color;
  });
}

/** Input of the `get-communication-advice` Rovo action: a receiver name, colours, or both (colours win). */
export function parseAdviceInput(payload: unknown): AdviceInput {
  const record = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
  const { receiver, colors } = record;
  if (receiver !== undefined && typeof receiver !== 'string') throw new ValidationError('receiver must be a name');
  if (colors !== undefined && typeof colors !== 'string') throw new ValidationError('colors must be text such as "D, I"');
  const hasReceiver = typeof receiver === 'string' && receiver.trim().length > 0;
  if (!hasReceiver && colors === undefined) {
    throw new ValidationError('Say who you are communicating with, or which colours predominate in them');
  }
  return {
    ...(hasReceiver ? { receiver } : {}),
    ...(colors !== undefined ? { colors: parseColors(colors) } : {}),
  };
}

/** Inbound adapter for the Rovo agent: who is writing comes from the platform, never from the input. */
export function createAdviceAction(service: CoachingService, authorize: () => Promise<void> = async () => undefined) {
  return async (payload: unknown, context: PrincipalContext | undefined): Promise<CoachingAdvice | { error: string }> => {
    const authorAccountId = requirePrincipal(context);
    try {
      await authorize();
      return await service.advise(authorAccountId, parseAdviceInput(payload));
    } catch (error) {
      // A bad input is something the agent can explain to the user; anything else is a real failure.
      if (error instanceof ValidationError || error instanceof AccessDeniedError) return { error: error.message };
      throw error;
    }
  };
}

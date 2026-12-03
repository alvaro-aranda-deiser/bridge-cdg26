import { requirePrincipal, type PrincipalContext } from '../../shared/controllers/guards/require-user';
import type { DiscColor } from '../../profile/services/domain/disc';
import { ValidationError } from '../../shared/domain/errors';
import type { CoachingAdvice, CoachingService } from '../services/coaching.service';

const COLOR_WORDS: Record<string, DiscColor> = {
  d: 'D',
  dominance: 'D',
  dominant: 'D',
  i: 'I',
  influence: 'I',
  influential: 'I',
  s: 'S',
  steadiness: 'S',
  steady: 'S',
  c: 'C',
  conscientiousness: 'C',
  conscientious: 'C',
};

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
    const color = COLOR_WORDS[word];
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
    throw new ValidationError('Say who you are writing to, or which colours predominate in them');
  }
  return {
    ...(hasReceiver ? { receiver } : {}),
    ...(colors !== undefined ? { colors: parseColors(colors) } : {}),
  };
}

/** Inbound adapter for the Rovo agent: who is writing comes from the platform, never from the input. */
export function createAdviceAction(service: CoachingService) {
  return async (payload: unknown, context: PrincipalContext | undefined): Promise<CoachingAdvice | { error: string }> => {
    const authorAccountId = requirePrincipal(context);
    try {
      return await service.advise(authorAccountId, parseAdviceInput(payload));
    } catch (error) {
      // A bad input is something the agent can explain to the user; anything else is a real failure.
      if (error instanceof ValidationError) return { error: error.message };
      throw error;
    }
  };
}

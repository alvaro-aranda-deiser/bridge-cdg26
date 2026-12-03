import { requirePrincipal, type PrincipalContext } from '../../shared/controllers/guards/require-user';
import { ValidationError } from '../../shared/domain/errors';
import type { CoachingAdvice, CoachingService } from '../services/coaching.service';

/** Input of the `get-communication-advice` Rovo action. */
export function parseAdviceInput(payload: unknown): { receiver: string } {
  const receiver = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>).receiver : undefined;
  if (typeof receiver !== 'string') throw new ValidationError('receiver must be the name of the person being written to');
  return { receiver };
}

/** Inbound adapter for the Rovo agent: who is writing comes from the platform, never from the input. */
export function createAdviceAction(service: CoachingService) {
  return async (payload: unknown, context: PrincipalContext | undefined): Promise<CoachingAdvice | { error: string }> => {
    const authorAccountId = requirePrincipal(context);
    try {
      const { receiver } = parseAdviceInput(payload);
      return await service.advise(authorAccountId, receiver);
    } catch (error) {
      // A bad input is something the agent can explain to the user; anything else is a real failure.
      if (error instanceof ValidationError) return { error: error.message };
      throw error;
    }
  };
}

import { requirePrincipal, type PrincipalContext } from '../../shared/controllers/guards/require-user';
import { AccessDeniedError, ValidationError } from '../../shared/domain/errors';
import type { ProgressService } from '../services/progress.service';
import { parseLogInput } from './dto';

export { parseLogInput };

/**
 * Inbound adapter for the Rovo agent (`log-consultation`): who is writing comes from the platform, never from the
 * input, so an agent can only ever add to the progress of the person it is talking to.
 */
export function createLogConsultationAction(service: ProgressService, authorize: () => Promise<void> = async () => undefined) {
  return async (payload: unknown, context: PrincipalContext | undefined): Promise<{ logged: true } | { error: string }> => {
    const authorAccountId = requirePrincipal(context);
    try {
      await authorize();
      await service.log(authorAccountId, parseLogInput(payload));
      return { logged: true };
    } catch (error) {
      // A bad input is something the agent can correct; anything else is a real failure.
      if (error instanceof ValidationError || error instanceof AccessDeniedError) return { error: error.message };
      throw error;
    }
  };
}

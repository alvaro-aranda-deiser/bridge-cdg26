import type { SourceAvailabilityPort } from '../services/ports/source-availability.port';

/**
 * Placeholder until the analysis phase (F4) can probe each source with its scope and connection.
 * Until then no source is read, so none is reported as connected.
 */
export class StaticSourceAvailabilityAdapter implements SourceAvailabilityPort {
  async isConnected(): Promise<boolean> {
    return false;
  }
}

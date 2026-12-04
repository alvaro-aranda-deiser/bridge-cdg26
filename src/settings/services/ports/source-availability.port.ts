/**
 * Outbound port: whether Bridge can really read a text source, with the scopes and connections in place.
 * A missing scope returns empty data without an error, so this has to be checked explicitly, not assumed.
 */
export interface SourceAvailabilityPort {
  isConnected(sourceId: string): Promise<boolean>;
}

export interface ServiceDesk {
  readonly id: string;
  readonly projectKey: string;
}

/** Outbound port: the JSM service desks where the current caller is an agent. */
export interface ServiceDeskAccessPort {
  listAgentServiceDesks(): Promise<ServiceDesk[]>;
}

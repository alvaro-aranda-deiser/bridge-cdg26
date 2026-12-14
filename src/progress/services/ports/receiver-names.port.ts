export interface ReceiverInfo {
  readonly displayName: string;
  readonly avatarUrl?: string;
}

/** Outbound port: name and picture of the people a message was written to. Unknown ids are simply absent. */
export interface ReceiverNamesPort {
  lookup(accountIds: readonly string[]): Promise<Map<string, ReceiverInfo>>;
}

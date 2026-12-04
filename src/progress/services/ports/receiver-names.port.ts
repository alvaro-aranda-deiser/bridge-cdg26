/** Outbound port: display names for the people a message was written to. Unknown ids are simply absent. */
export interface ReceiverNamesPort {
  displayNames(accountIds: readonly string[]): Promise<Map<string, string>>;
}

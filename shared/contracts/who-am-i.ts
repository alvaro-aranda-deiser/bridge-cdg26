/** Contract shared by backend (resolver response) and frontend (invoke result). */
export interface WhoAmIResponse {
  readonly accountId: string;
  readonly displayName: string;
}

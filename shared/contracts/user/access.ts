/** What the caller may see, so the UI can show the right tabs. The backend enforces it either way. */
export interface AccessResponse {
  readonly isBridgeAdmin: boolean;
  readonly isJsmAgent: boolean;
}

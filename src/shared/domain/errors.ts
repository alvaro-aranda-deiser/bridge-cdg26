/** Business-level errors. Controllers translate them; adapters raise them. */

export class AccessDeniedError extends Error {
  override readonly name = 'AccessDeniedError';
}

export class UpstreamError extends Error {
  override readonly name = 'UpstreamError';
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

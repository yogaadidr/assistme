import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** An expected refusal, sent to the browser as `{ code, message, ...details }`. */
export class ApiError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly details: { fields?: Record<string, string>; latest?: unknown } = {},
  ) {
    super(message);
  }
}

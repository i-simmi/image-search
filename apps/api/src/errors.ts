import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Logger } from "./logger.ts";

declare module "hono" {
  interface ContextVariableMap {
    requestId: string;
  }
}

/** An error the client is allowed to see. Anything else becomes a generic 500. */
export class AppError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: string;

  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

/** Maps every thrown error to the JSON error body. Stack traces are logged, never sent. */
export function errorResponse(logger: Logger, error: unknown, c: Context) {
  const requestId = c.get("requestId");
  if (error instanceof AppError) {
    return c.json({ error: { code: error.code, message: error.message }, requestId }, error.status);
  }
  logger.error({ err: error, requestId }, "unhandled error");
  return c.json(
    { error: { code: "internal_error", message: "Something went wrong. Try again." }, requestId },
    500,
  );
}

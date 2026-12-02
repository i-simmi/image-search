import { randomUUID } from "node:crypto";
import { Hono, type Context, type Next } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Config } from "./config.ts";
import { errorResponse } from "./errors.ts";
import type { InterpretService } from "./interpret/service.ts";
import type { Logger } from "./logger.ts";
import type { RateLimiter } from "./limits.ts";
import type { PhotoSource } from "./photos/types.ts";
import { healthRoute } from "./routes/health.ts";
import { interpretRoute } from "./routes/interpret.ts";
import { photosRoute } from "./routes/photos.ts";

export interface AppDeps {
  config: Pick<Config, "corsOrigins" | "trustProxy" | "maxBodyBytes" | "maxDescribeChars" | "webDist">;
  logger: Logger;
  photos: PhotoSource;
  interpreter: InterpretService;
  limiter: RateLimiter;
  interpreterMode: "claude" | "rules";
}

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** The address a rate limit is counted against. Forwarded headers are believed only when TRUST_PROXY is on. */
function clientAddress(c: Context, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = c.req.header("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  }
  const node = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return node?.incoming?.socket?.remoteAddress ?? "unknown";
}

/** Builds the HTTP application. Everything it needs comes in through `deps`, so tests can replace any part. */
export function createApp(deps: AppDeps) {
  const app = new Hono();

  app.use("*", async (c, next) => {
    const incoming = c.req.header("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    c.set("requestId", requestId);
    c.header("X-Request-Id", requestId);
    const started = performance.now();
    await next();
    deps.logger.info(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - started),
      },
      "request",
    );
  });

  app.use("*", secureHeaders());
  app.use(
    "/api/*",
    cors({
      origin: (origin) => (deps.config.corsOrigins.includes(origin) ? origin : null),
      allowMethods: ["GET", "POST"],
    }),
  );
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: deps.config.maxBodyBytes,
      onError: (c) =>
        c.json({ error: { code: "body_too_large", message: "The request body is too large." } }, 413),
    }),
  );

  const limited = async (c: Context, next: Next) => {
    const decision = deps.limiter.consume(clientAddress(c, deps.config.trustProxy));
    if (!decision.allowed) {
      c.header("Retry-After", String(decision.retryAfterSeconds));
      return c.json(
        { error: { code: "rate_limited", message: "Too many requests. Wait a minute and try again." } },
        429,
      );
    }
    await next();
  };
  app.use("/api/interpret", limited);
  app.use("/api/photos", limited);
  app.use("/api/photos/*", limited);

  app.route(
    "/api/health",
    healthRoute({ photosMode: deps.photos.mode, interpreterMode: deps.interpreterMode }),
  );
  app.route(
    "/api/interpret",
    interpretRoute({ interpreter: deps.interpreter, maxChars: deps.config.maxDescribeChars }),
  );
  app.route("/api/photos", photosRoute({ photos: deps.photos }));

  // With WEB_DIST set, the built page is served from the same origin (the Docker image does this).
  // Unknown paths under /api stay JSON 404s; any other unknown path gets index.html for the page.
  if (deps.config.webDist) {
    const root = deps.config.webDist;
    app.use("/*", serveStatic({ root }));
    app.get("*", (c, next) =>
      c.req.path.startsWith("/api/") ? next() : serveStatic({ root, path: "index.html" })(c, next),
    );
  }

  app.notFound((c) =>
    c.json(
      { error: { code: "not_found", message: "No such endpoint." }, requestId: c.get("requestId") },
      404,
    ),
  );
  app.onError((error, c) => errorResponse(deps.logger, error, c));

  return app;
}

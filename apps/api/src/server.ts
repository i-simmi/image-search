import Anthropic from "@anthropic-ai/sdk";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createTtlCache } from "./cache.ts";
import { createAnthropicCall, createClaudeInterpreter } from "./interpret/claude.ts";
import { createInterpretService } from "./interpret/service.ts";
import { createLogger } from "./logger.ts";
import { createRateLimiter, createSpendCap } from "./limits.ts";
import { createSampleSource } from "./photos/samples.ts";
import { createUnsplashSource } from "./photos/unsplash.ts";

const SHUTDOWN_GRACE_MS = 10_000;

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig(process.env);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

const logger = createLogger(config.logLevel);

const photos = config.unsplashAccessKey
  ? createUnsplashSource({ accessKey: config.unsplashAccessKey, timeoutMs: config.unsplashTimeoutMs, logger })
  : createSampleSource();

const claude = config.anthropicApiKey
  ? createClaudeInterpreter(
      createAnthropicCall(new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 1 }), {
        model: config.anthropicModel,
        timeoutMs: config.modelTimeoutMs,
      }),
    )
  : undefined;

const interpreter = createInterpretService({
  claude,
  model: config.anthropicModel,
  cache: createTtlCache({ ttlMs: config.interpretCacheSeconds * 1000, maxEntries: 500 }),
  spendCap: createSpendCap({ capUsd: config.dailySpendCapUsd }),
  logger,
});

const app = createApp({
  config,
  logger,
  photos,
  interpreter,
  limiter: createRateLimiter({ limitPerMinute: config.rateLimitPerMinute }),
  interpreterMode: claude ? "claude" : "rules",
});

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info(
    { port: info.port, photos: photos.mode, interpreter: claude ? "claude" : "rules" },
    "listening",
  );
});

// Stop taking new requests on SIGTERM (what Docker sends) and let in-flight ones finish, with a time limit.
function shutdown(signal: NodeJS.Signals) {
  logger.info({ signal }, "shutting down");
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

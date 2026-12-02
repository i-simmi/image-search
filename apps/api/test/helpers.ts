import { createLogger } from "../src/logger.ts";
import type { Config } from "../src/config.ts";

export const silentLogger = createLogger("silent");

export const TEST_KEY = "test-unsplash-key-do-not-leak";

export function makeConfig(overrides: Partial<Config> = {}): Config {
  return {
    anthropicApiKey: undefined,
    anthropicModel: "claude-haiku-5-5",
    modelTimeoutMs: 15000,
    unsplashAccessKey: undefined,
    unsplashTimeoutMs: 8000,
    port: 8787,
    logLevel: "silent",
    corsOrigins: ["http://localhost:5173"],
    trustProxy: false,
    maxDescribeChars: 300,
    maxBodyBytes: 4096,
    rateLimitPerMinute: 20,
    dailySpendCapUsd: 1,
    interpretCacheSeconds: 600,
    webDist: undefined,
    ...overrides,
  };
}

/** A fetch that answers from a function, so tests can see each request the Unsplash client makes. */
export function fakeFetch(
  handler: (url: URL, init: RequestInit) => Response | Promise<Response>,
): typeof fetch {
  return (input, init) =>
    Promise.resolve(handler(new URL(input instanceof Request ? input.url : input), init ?? {}));
}

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

import { z } from "zod";
import { MODEL_PRICES } from "./prices.ts";

export interface Config {
  anthropicApiKey: string | undefined;
  anthropicModel: string;
  modelTimeoutMs: number;
  unsplashAccessKey: string | undefined;
  unsplashTimeoutMs: number;
  port: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  corsOrigins: string[];
  trustProxy: boolean;
  maxDescribeChars: number;
  maxBodyBytes: number;
  rateLimitPerMinute: number;
  dailySpendCapUsd: number;
  interpretCacheSeconds: number;
  webDist: string | undefined;
}

// An empty value in .env.example means "not set", not an empty key.
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const integer = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).default(fallback);

const EnvSchema = z
  .object({
    ANTHROPIC_API_KEY: optionalString,
    ANTHROPIC_MODEL: z.string().trim().default("claude-haiku-5-5"),
    MODEL_TIMEOUT_MS: integer(1000, 60000, 15000),
    UNSPLASH_ACCESS_KEY: optionalString,
    UNSPLASH_TIMEOUT_MS: integer(1000, 30000, 8000),
    PORT: integer(1, 65535, 8787),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:5173")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    TRUST_PROXY: z.enum(["true", "false"]).default("false"),
    MAX_DESCRIBE_CHARS: integer(10, 1000, 300),
    MAX_BODY_BYTES: integer(256, 65536, 4096),
    RATE_LIMIT_PER_MINUTE: integer(1, 1000, 20),
    DAILY_SPEND_CAP_USD: z.coerce.number().positive().max(1000).default(1),
    INTERPRET_CACHE_SECONDS: integer(0, 3600, 600),
    WEB_DIST: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.ANTHROPIC_API_KEY && !(env.ANTHROPIC_MODEL in MODEL_PRICES)) {
      ctx.addIssue({
        code: "custom",
        path: ["ANTHROPIC_MODEL"],
        message: `no price is listed for ${env.ANTHROPIC_MODEL}; add it to src/prices.ts first`,
      });
    }
  })
  .transform((env): Config => ({
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    anthropicModel: env.ANTHROPIC_MODEL,
    modelTimeoutMs: env.MODEL_TIMEOUT_MS,
    unsplashAccessKey: env.UNSPLASH_ACCESS_KEY,
    unsplashTimeoutMs: env.UNSPLASH_TIMEOUT_MS,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    corsOrigins: env.CORS_ORIGINS,
    trustProxy: env.TRUST_PROXY === "true",
    maxDescribeChars: env.MAX_DESCRIBE_CHARS,
    maxBodyBytes: env.MAX_BODY_BYTES,
    rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE,
    dailySpendCapUsd: env.DAILY_SPEND_CAP_USD,
    interpretCacheSeconds: env.INTERPRET_CACHE_SECONDS,
    webDist: env.WEB_DIST,
  }));

/**
 * Reads and checks the environment once at start-up. A bad value stops the process with a list of
 * every problem, so nobody finds out about a typo in a live request.
 */
export function loadConfig(source: Record<string, string | undefined>): Config {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${lines.join("\n")}`);
  }
  return parsed.data;
}

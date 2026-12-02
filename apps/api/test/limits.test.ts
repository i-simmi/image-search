import { describe, expect, it } from "vitest";
import { createRateLimiter, createSpendCap } from "../src/limits.ts";
import { createTtlCache } from "../src/cache.ts";
import { costUsd } from "../src/prices.ts";

describe("rate limiter", () => {
  it("allows the limit inside one minute and says how long to wait after that", () => {
    let time = 0;
    const limiter = createRateLimiter({ limitPerMinute: 2, now: () => time });

    expect(limiter.consume("1.2.3.4")).toEqual({ allowed: true });
    expect(limiter.consume("1.2.3.4")).toEqual({ allowed: true });
    time = 15_000;
    expect(limiter.consume("1.2.3.4")).toEqual({ allowed: false, retryAfterSeconds: 45 });
  });

  it("counts each address separately and opens a new window after a minute", () => {
    let time = 0;
    const limiter = createRateLimiter({ limitPerMinute: 1, now: () => time });
    expect(limiter.consume("a").allowed).toBe(true);
    expect(limiter.consume("b").allowed).toBe(true);
    time = 60_000;
    expect(limiter.consume("a").allowed).toBe(true);
  });
});

describe("daily spend cap", () => {
  it("stops once the total reaches the cap, and starts again at UTC midnight", () => {
    let time = Date.parse("2026-12-03T23:59:00Z");
    const cap = createSpendCap({ capUsd: 0.5, now: () => time });

    cap.record(0.3);
    expect(cap.isExceeded()).toBe(false);
    cap.record(0.2);
    expect(cap.isExceeded()).toBe(true);

    time = Date.parse("2026-12-04T00:00:05Z");
    expect(cap.isExceeded()).toBe(false);
    expect(cap.spentToday()).toBe(0);
  });
});

describe("prices", () => {
  it("prices Haiku 5.5 at $0.10 in and $0.50 out per million tokens", () => {
    expect(costUsd("claude-haiku-5-5", 1_000_000, 1_000_000)).toBeCloseTo(0.6, 10);
  });

  it("refuses a model with no listed price", () => {
    expect(() => costUsd("claude-unknown", 1, 1)).toThrow(/no price/);
  });
});

describe("TTL cache", () => {
  it("forgets an entry after its time to live and evicts the oldest when full", () => {
    let time = 0;
    const cache = createTtlCache<string>({ ttlMs: 1000, maxEntries: 2, now: () => time });
    cache.set("a", "1");
    cache.set("b", "2");
    cache.set("c", "3");
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("c")).toBe("3");
    time = 1000;
    expect(cache.get("c")).toBeUndefined();
  });
});

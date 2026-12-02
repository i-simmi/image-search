import { describe, expect, it, vi } from "vitest";
import { createTtlCache } from "../src/cache.ts";
import { createSpendCap } from "../src/limits.ts";
import type { ClaudeInterpreter, ClaudeOutcome } from "../src/interpret/claude.ts";
import { createInterpretService } from "../src/interpret/service.ts";
import { AppError } from "../src/errors.ts";
import { silentLogger } from "./helpers.ts";

const signal = new AbortController().signal;

const modelAnswer: ClaudeOutcome = {
  ok: true,
  value: {
    filters: { query: "lake", orientation: "landscape", color: "blue", orderBy: "relevant" },
    explanation: "Landscape photos of a lake in blue.",
  },
  inputTokens: 1000,
  outputTokens: 100,
};

function makeService(options: { claude?: ClaudeInterpreter; capUsd?: number; now?: () => number } = {}) {
  const now = options.now ?? (() => Date.parse("2026-12-03T10:00:00Z"));
  return createInterpretService({
    claude: options.claude,
    model: "claude-haiku-5-5",
    cache: createTtlCache({ ttlMs: 60_000, maxEntries: 10, now }),
    spendCap: createSpendCap({ capUsd: options.capUsd ?? 1, now }),
    logger: silentLogger,
  });
}

describe("interpret service", () => {
  it("uses the rules and makes no model call when there is no key", async () => {
    const claude = { interpret: vi.fn() } satisfies ClaudeInterpreter;
    const service = makeService({ claude: undefined });
    const answer = await service.interpret("a wide banner of mountains", signal);
    expect(answer).toMatchObject({ source: "rules", fallbackReason: null, cached: false, usage: null });
    expect(answer.filters.orientation).toBe("landscape");
    expect(claude.interpret).not.toHaveBeenCalled();
  });

  it("returns the model's filters, records the cost, and caches the answer", async () => {
    const interpret = vi.fn(() => Promise.resolve(modelAnswer));
    const service = makeService({ claude: { interpret } });

    const first = await service.interpret("lake pictures in blue", signal);
    expect(first.source).toBe("claude");
    expect(first.usage?.costUsd).toBeCloseTo(0.00015, 8);

    const second = await service.interpret("Lake   pictures in blue", signal);
    expect(second).toMatchObject({ source: "claude", cached: true, usage: null });
    expect(interpret).toHaveBeenCalledTimes(1);
  });

  it("falls back to the rules, and says why, when the model refuses", async () => {
    const service = makeService({
      claude: {
        interpret: () => Promise.resolve({ ok: false, reason: "refusal", inputTokens: 500, outputTokens: 0 }),
      },
    });
    const answer = await service.interpret("a wide banner of mountains", signal);
    expect(answer).toMatchObject({ source: "rules", fallbackReason: "refusal", cached: false });
    expect(answer.usage?.inputTokens).toBe(500);
  });

  it("does not cache a fallback, so a one-off failure is retried next time", async () => {
    const interpret = vi
      .fn<ClaudeInterpreter["interpret"]>()
      .mockResolvedValueOnce({ ok: false, reason: "unavailable", inputTokens: 0, outputTokens: 0 })
      .mockResolvedValueOnce(modelAnswer);
    const service = makeService({ claude: { interpret } });
    await service.interpret("lake", signal);
    const retry = await service.interpret("lake", signal);
    expect(retry.source).toBe("claude");
    expect(interpret).toHaveBeenCalledTimes(2);
  });

  it("answers 429 without calling the model once today's budget is used up", async () => {
    const interpret = vi.fn(() => Promise.resolve(modelAnswer));
    const service = makeService({ claude: { interpret }, capUsd: 0.0001 });

    await service.interpret("lake", signal);
    const error = await service.interpret("forest", signal).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 429, code: "spend_cap_reached" });
    expect(interpret).toHaveBeenCalledTimes(1);
  });
});

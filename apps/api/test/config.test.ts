import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.ts";

describe("configuration", () => {
  it("applies defaults and treats an empty key as not set", () => {
    const config = loadConfig({ ANTHROPIC_API_KEY: "", UNSPLASH_ACCESS_KEY: "  " });
    expect(config).toMatchObject({
      anthropicApiKey: undefined,
      unsplashAccessKey: undefined,
      anthropicModel: "claude-haiku-5-5",
      port: 8787,
      dailySpendCapUsd: 1,
      corsOrigins: ["http://localhost:5173"],
    });
  });

  it("lists every bad value at once, so one restart shows all of them", () => {
    expect(() => loadConfig({ PORT: "eighty", RATE_LIMIT_PER_MINUTE: "0", LOG_LEVEL: "loud" })).toThrow(
      /PORT[\s\S]*LOG_LEVEL[\s\S]*RATE_LIMIT_PER_MINUTE/,
    );
  });

  it("refuses a model that has no listed price when a key is set", () => {
    expect(() => loadConfig({ ANTHROPIC_API_KEY: "sk-test", ANTHROPIC_MODEL: "claude-mystery" })).toThrow(
      /no price is listed for claude-mystery/,
    );
  });
});

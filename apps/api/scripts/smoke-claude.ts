// Opt-in live check of the Claude path. Each run is one real, billed request, so run it by hand.
// Usage: pnpm --filter @image-search/api smoke:claude "calm portrait photos for a yoga studio"
import Anthropic from "@anthropic-ai/sdk";
import { loadConfig } from "../src/config.ts";
import { createAnthropicCall, createClaudeInterpreter } from "../src/interpret/claude.ts";
import { costUsd } from "../src/prices.ts";

const config = loadConfig(process.env);
const text = process.argv.slice(2).join(" ").trim();

if (!config.anthropicApiKey) {
  process.stderr.write("Set ANTHROPIC_API_KEY to run the live check.\n");
  process.exit(1);
}
if (!text) {
  process.stderr.write('Give a description, for example: smoke:claude "a wide banner of mountains"\n');
  process.exit(1);
}

const interpreter = createClaudeInterpreter(
  createAnthropicCall(new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 1 }), {
    model: config.anthropicModel,
    timeoutMs: config.modelTimeoutMs,
  }),
);
const outcome = await interpreter.interpret(text, AbortSignal.timeout(config.modelTimeoutMs));
const report = {
  model: config.anthropicModel,
  text,
  outcome,
  costUsd: costUsd(config.anthropicModel, outcome.inputTokens, outcome.outputTokens),
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

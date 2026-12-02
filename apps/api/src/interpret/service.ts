import type { InterpretResponse } from "@image-search/shared";
import { AppError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import { costUsd } from "../prices.ts";
import type { TtlCache } from "../cache.ts";
import type { SpendCap } from "../limits.ts";
import type { ClaudeInterpreter } from "./claude.ts";
import { interpretWithRules } from "./rules.ts";

export interface InterpretService {
  interpret(text: string, signal: AbortSignal): Promise<InterpretResponse>;
}

type CachedAnswer = Omit<InterpretResponse, "cached" | "usage">;

/**
 * Chooses between the model and the rules. Without a key only the rules run. With a key the model
 * runs unless the daily budget is used up; any model refusal, bad output or outage falls back to
 * the rules, and the response says why.
 */
export function createInterpretService(deps: {
  claude: ClaudeInterpreter | undefined;
  model: string;
  cache: TtlCache<CachedAnswer>;
  spendCap: SpendCap;
  logger: Logger;
}): InterpretService {
  return {
    async interpret(text, signal) {
      const key = text.toLowerCase().replace(/\s+/g, " ");
      const cached = deps.cache.get(key);
      if (cached) return { ...cached, cached: true, usage: null };

      if (!deps.claude) {
        const rules = interpretWithRules(text);
        return { ...rules, source: "rules", fallbackReason: null, cached: false, usage: null };
      }

      if (deps.spendCap.isExceeded()) {
        throw new AppError(
          429,
          "spend_cap_reached",
          "Today's model budget is used up. Search by keyword, or try again tomorrow.",
        );
      }

      const outcome = await deps.claude.interpret(text, signal);
      const usage = {
        inputTokens: outcome.inputTokens,
        outputTokens: outcome.outputTokens,
        costUsd: costUsd(deps.model, outcome.inputTokens, outcome.outputTokens),
      };
      deps.spendCap.record(usage.costUsd);

      if (outcome.ok) {
        const answer: CachedAnswer = {
          filters: outcome.value.filters,
          explanation: outcome.value.explanation,
          source: "claude",
          fallbackReason: null,
        };
        deps.cache.set(key, answer);
        deps.logger.info({ source: "claude", ...usage }, "interpreted request");
        return { ...answer, cached: false, usage };
      }

      deps.logger.warn({ reason: outcome.reason, ...usage }, "model answer not used, using rules");
      const rules = interpretWithRules(text);
      return {
        ...rules,
        source: "rules",
        fallbackReason: outcome.reason,
        cached: false,
        usage,
      };
    },
  };
}

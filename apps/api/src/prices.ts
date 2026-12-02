/**
 * Dollars per million tokens, from Anthropic's published prices. Haiku's price is for prompts up to
 * 100K tokens; this app's prompts are far smaller. A model missing here cannot be configured.
 */
export const MODEL_PRICES: Readonly<Record<string, { inputPerMillion: number; outputPerMillion: number }>> = {
  "claude-haiku-5-5": { inputPerMillion: 0.1, outputPerMillion: 0.5 },
  "claude-sonnet-5-5": { inputPerMillion: 2, outputPerMillion: 10 },
  "claude-opus-5-5": { inputPerMillion: 4, outputPerMillion: 20 },
};

/** Cost in dollars of one call, from the token counts the API reports. */
export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = MODEL_PRICES[model];
  if (!price) throw new Error(`no price for model ${model}`);
  return (inputTokens * price.inputPerMillion + outputTokens * price.outputPerMillion) / 1_000_000;
}

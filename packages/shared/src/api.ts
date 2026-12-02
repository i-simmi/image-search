import { z } from "zod";
import { FiltersSchema } from "./filters.ts";

/** Body of every error response. The code is stable; the message is for people. */
export const ErrorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  requestId: z.string().optional(),
});

/** Where the filters came from: the Claude model, or the offline rules (also the fallback). */
export const InterpretResponseSchema = z.object({
  filters: FiltersSchema,
  explanation: z.string(),
  source: z.enum(["claude", "rules"]),
  fallbackReason: z.string().nullable(),
  cached: z.boolean(),
  usage: z
    .object({
      inputTokens: z.number().int().nonnegative(),
      outputTokens: z.number().int().nonnegative(),
      costUsd: z.number().nonnegative(),
    })
    .nullable(),
});

export const DownloadResponseSchema = z.object({ url: z.string().min(1) });

export type InterpretResponse = z.infer<typeof InterpretResponseSchema>;
export type ErrorBody = z.infer<typeof ErrorBodySchema>;

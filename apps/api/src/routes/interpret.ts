import { Hono } from "hono";
import { z } from "zod";
import { AppError } from "../errors.ts";
import type { InterpretService } from "../interpret/service.ts";

/** POST /api/interpret: a plain-language request in, checked search filters out. */
export function interpretRoute(deps: { interpreter: InterpretService; maxChars: number }): Hono {
  const app = new Hono();

  app.post("/", async (c) => {
    const body: unknown = await c.req.json().catch(() => undefined);
    const text = z.object({ text: z.string() }).safeParse(body);
    if (!text.success) throw new AppError(400, "input_invalid", 'Send the description as { "text": "..." }.');

    const trimmed = text.data.text.trim();
    if (trimmed.length === 0) throw new AppError(400, "input_empty", "Describe the photo you need first.");
    if (trimmed.length > deps.maxChars) {
      throw new AppError(400, "input_too_long", `Keep the description to ${deps.maxChars} characters.`);
    }

    const answer = await deps.interpreter.interpret(trimmed, c.req.raw.signal);
    return c.json(answer);
  });

  return app;
}

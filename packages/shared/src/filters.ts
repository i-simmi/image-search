import { z } from "zod";
import { COLORS, ORDER_BY, ORIENTATIONS } from "./constants.ts";

/** The structured search that both the rules and the model produce. */
export const FiltersSchema = z.object({
  query: z.string().trim().min(1).max(100),
  orientation: z.enum(ORIENTATIONS),
  color: z.enum(COLORS),
  orderBy: z.enum(ORDER_BY),
});

export type SearchFilters = z.infer<typeof FiltersSchema>;

export type Orientation = (typeof ORIENTATIONS)[number];
export type Color = (typeof COLORS)[number];

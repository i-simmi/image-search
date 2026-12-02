import { COLORS, ORDER_BY, ORIENTATIONS } from "@image-search/shared";
import { Hono } from "hono";
import { z } from "zod";
import { AppError } from "../errors.ts";
import type { PhotoSource } from "../photos/types.ts";

const SearchQuery = z.object({
  query: z.string().trim().min(1, "Enter a search word.").max(100),
  orientation: z.enum(ORIENTATIONS).default("none"),
  color: z.enum(COLORS).default("none"),
  orderBy: z.enum(ORDER_BY).default("relevant"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  perPage: z.coerce.number().int().min(1).max(30).default(12),
});

const PhotoId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, "Unknown photo id.");

/** GET /api/photos and POST /api/photos/:id/download. */
export function photosRoute(deps: { photos: PhotoSource }): Hono {
  const app = new Hono();

  app.get("/", async (c) => {
    const parsed = SearchQuery.safeParse(c.req.query());
    if (!parsed.success) {
      throw new AppError(400, "query_invalid", parsed.error.issues[0]?.message ?? "Invalid search.");
    }
    const { query, orientation, color, orderBy, page, perPage } = parsed.data;
    const result = await deps.photos.search(
      { filters: { query, orientation, color, orderBy }, page, perPage },
      c.req.raw.signal,
    );
    return c.json(result);
  });

  app.post("/:id/download", async (c) => {
    const id = PhotoId.safeParse(c.req.param("id"));
    if (!id.success)
      throw new AppError(400, "photo_id_invalid", id.error.issues[0]?.message ?? "Unknown photo id.");
    const url = await deps.photos.downloadUrl(id.data, c.req.raw.signal);
    return c.json({ url });
  });

  return app;
}

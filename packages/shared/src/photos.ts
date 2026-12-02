import { z } from "zod";

/**
 * One photo as the browser sees it. `unsplash` photos carry the photographer's real attribution and
 * are only hotlinked, never re-hosted. `sample` photos are placeholders made locally when there is
 * no Unsplash key, so the page never presents them as Unsplash photographs.
 */
export const PhotoSchema = z.object({
  id: z.string().min(1),
  source: z.enum(["unsplash", "sample"]),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  urls: z.object({
    regular: z.string().min(1),
    small: z.string().min(1),
  }),
  photographer: z.object({
    name: z.string().min(1),
    profileUrl: z.string(),
  }),
});

export const PhotoPageSchema = z.object({
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
  photos: z.array(PhotoSchema),
});

export type Photo = z.infer<typeof PhotoSchema>;
export type PhotoPage = z.infer<typeof PhotoPageSchema>;

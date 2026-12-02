import type { Photo, PhotoPage } from "@image-search/shared";
import { z } from "zod";
import { AppError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import type { PhotoSearch, PhotoSource } from "./types.ts";

/*
 * Unsplash API reference: https://unsplash.com/documentation (search, download tracking, Client-ID
 * authorisation, Accept-Version v1). Guidelines: http://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines
 * (hotlink the photo.urls the API returns; call photo.links.download_location when a user downloads).
 */
const API_ORIGIN = "https://api.unsplash.com";
const MAX_REMEMBERED_PHOTOS = 2000;

const UpstreamPhotoSchema = z.object({
  id: z.string().min(1),
  alt_description: z.string().nullable(),
  description: z.string().nullable(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  urls: z.object({ regular: z.url(), small: z.url() }),
  user: z.object({ name: z.string().min(1), links: z.object({ html: z.url() }) }),
  // The download location is later called from this server, so only Unsplash's own host is accepted.
  links: z.object({
    download_location: z.url().refine((url) => new URL(url).origin === API_ORIGIN, "not an Unsplash URL"),
  }),
});

const UpstreamSearchSchema = z.object({
  total: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
  results: z.array(UpstreamPhotoSchema),
});

const UpstreamDownloadSchema = z.object({ url: z.url() });

type UpstreamPhoto = z.infer<typeof UpstreamPhotoSchema>;

function toPhoto(item: UpstreamPhoto): Photo {
  return {
    id: item.id,
    source: "unsplash",
    alt: item.alt_description ?? item.description ?? "",
    width: item.width,
    height: item.height,
    urls: { regular: item.urls.regular, small: item.urls.small },
    photographer: { name: item.user.name, profileUrl: item.user.links.html },
  };
}

export function createUnsplashSource(options: {
  accessKey: string;
  timeoutMs: number;
  logger: Logger;
  fetch?: typeof fetch;
}): PhotoSource {
  const doFetch = options.fetch ?? fetch;
  // Download locations are remembered from search results, so the browser never supplies a URL to call.
  const downloadLocations = new Map<string, string>();

  const send = async (url: URL, signal: AbortSignal): Promise<unknown> => {
    let response: Response;
    try {
      response = await doFetch(url, {
        headers: { Authorization: `Client-ID ${options.accessKey}`, "Accept-Version": "v1" },
        signal: AbortSignal.any([signal, AbortSignal.timeout(options.timeoutMs)]),
      });
    } catch (error) {
      options.logger.warn({ err: error }, "unsplash request failed");
      throw new AppError(502, "photo_upstream_error", "Unsplash could not be reached. Try again.");
    }
    options.logger.debug(
      { status: response.status, remaining: response.headers.get("X-Ratelimit-Remaining") },
      "unsplash response",
    );
    if (response.status === 429) {
      throw new AppError(
        429,
        "photo_rate_limited",
        "Unsplash has no requests left for now. Try again later.",
      );
    }
    if (!response.ok) {
      options.logger.warn({ status: response.status }, "unsplash returned an error");
      throw new AppError(502, "photo_upstream_error", "Unsplash returned an error. Try again.");
    }
    return response.json();
  };

  return {
    mode: "unsplash",

    async search({ filters, page, perPage }: PhotoSearch, signal) {
      const url = new URL("/search/photos", API_ORIGIN);
      url.searchParams.set("query", filters.query);
      url.searchParams.set("page", String(page));
      url.searchParams.set("per_page", String(perPage));
      url.searchParams.set("order_by", filters.orderBy);
      if (filters.orientation !== "none") url.searchParams.set("orientation", filters.orientation);
      if (filters.color !== "none") url.searchParams.set("color", filters.color);

      const parsed = UpstreamSearchSchema.safeParse(await send(url, signal));
      if (!parsed.success) {
        options.logger.warn(
          { issues: parsed.error.issues.length },
          "unsplash search did not match the schema",
        );
        throw new AppError(502, "photo_upstream_error", "Unsplash returned an unexpected answer.");
      }

      for (const item of parsed.data.results) {
        if (downloadLocations.size >= MAX_REMEMBERED_PHOTOS) downloadLocations.clear();
        downloadLocations.set(item.id, item.links.download_location);
      }
      const result: PhotoPage = {
        total: parsed.data.total,
        totalPages: parsed.data.total_pages,
        page,
        perPage,
        photos: parsed.data.results.map(toPhoto),
      };
      return result;
    },

    async downloadUrl(photoId, signal) {
      const location = downloadLocations.get(photoId);
      if (!location) {
        throw new AppError(404, "photo_unknown", "Search for this photo again, then download it.");
      }
      const parsed = UpstreamDownloadSchema.safeParse(await send(new URL(location), signal));
      if (!parsed.success) {
        throw new AppError(502, "photo_upstream_error", "Unsplash returned an unexpected answer.");
      }
      return parsed.data.url;
    },
  };
}

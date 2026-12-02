import {
  DownloadResponseSchema,
  ErrorBodySchema,
  InterpretResponseSchema,
  PhotoPageSchema,
  type InterpretResponse,
  type PhotoPage,
  type SearchFilters,
} from "@image-search/shared";
import type { z } from "zod";

/** A failed call, with the stable code the API sent (or a local one when the server could not be reached). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, schema: z.ZodType<T>, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (error) {
    // A cancelled request (React Query moved on) is not a network failure, so it is passed on unchanged.
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, "network", "The server could not be reached. Check that it is running.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = ErrorBodySchema.safeParse(body);
    if (error.success) throw new ApiError(response.status, error.data.error.code, error.data.error.message);
    throw new ApiError(response.status, "http_error", `The request failed (${response.status}).`);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(502, "bad_response", "The server sent an unexpected answer.");
  return parsed.data;
}

const postJson = { method: "POST", headers: { "Content-Type": "application/json" } };

export function interpretRequest(text: string): Promise<InterpretResponse> {
  return request("/api/interpret", InterpretResponseSchema, { ...postJson, body: JSON.stringify({ text }) });
}

export function searchPhotos(
  filters: SearchFilters,
  page: number,
  signal: AbortSignal,
  perPage = 12,
): Promise<PhotoPage> {
  const params = new URLSearchParams({
    query: filters.query,
    orientation: filters.orientation,
    color: filters.color,
    orderBy: filters.orderBy,
    page: String(page),
    perPage: String(perPage),
  });
  return request(`/api/photos?${params.toString()}`, PhotoPageSchema, { signal });
}

/** Tells the API the visitor downloaded a photo (Unsplash asks for this), and returns the file URL. */
export async function requestDownloadUrl(photoId: string): Promise<string> {
  const { url } = await request(
    `/api/photos/${encodeURIComponent(photoId)}/download`,
    DownloadResponseSchema,
    {
      ...postJson,
    },
  );
  return url;
}

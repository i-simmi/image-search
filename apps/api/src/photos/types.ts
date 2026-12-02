import type { PhotoPage, SearchFilters } from "@image-search/shared";

export interface PhotoSearch {
  filters: SearchFilters;
  page: number;
  perPage: number;
}

/**
 * Where photos come from: the Unsplash API when there is a key, or locally generated sample
 * placeholders when there is not. The routes do not know which one they have.
 */
export interface PhotoSource {
  readonly mode: "unsplash" | "samples";
  search(search: PhotoSearch, signal: AbortSignal): Promise<PhotoPage>;
  /** Returns the URL the visitor should get, after the download has been reported where the source requires it. */
  downloadUrl(photoId: string, signal: AbortSignal): Promise<string>;
}

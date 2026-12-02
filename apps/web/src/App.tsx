import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import type { InterpretResponse, Photo, SearchFilters } from "@image-search/shared";
import { useState } from "react";
import { ApiError, interpretRequest, requestDownloadUrl, searchPhotos } from "./api.ts";
import { FilterChips } from "./components/FilterChips.tsx";
import { Gallery } from "./components/Gallery.tsx";
import { SearchForm, type SearchMode } from "./components/SearchForm.tsx";
import { ThemeToggle } from "./components/ThemeToggle.tsx";
import { openDownload } from "./download.ts";

const DEFAULT_KEYWORD = "monkey";

function keywordFilters(query: string): SearchFilters {
  return { query, orientation: "none", color: "none", orderBy: "relevant" };
}

// Why the offline reader was used, in words a visitor can act on.
const FALLBACK_REASONS: Record<string, string> = {
  refusal: "The model declined this request.",
  truncated: "The model's answer was cut off.",
  invalid_output: "The model's answer could not be used.",
  unavailable: "The model is unavailable right now.",
};

function readingSource(reading: InterpretResponse): string {
  if (reading.source === "claude") return "Read by Claude.";
  if (reading.fallbackReason) {
    const reason = FALLBACK_REASONS[reading.fallbackReason] ?? "The model's answer was not used.";
    return `Read by the offline rules. ${reason}`;
  }
  return "Read by the offline rules. No model is configured on this server.";
}

export default function App() {
  const [mode, setMode] = useState<SearchMode>("keywords");
  const [submitted, setSubmitted] = useState<SearchFilters>(() => keywordFilters(DEFAULT_KEYWORD));
  const [reading, setReading] = useState<InterpretResponse | null>(null);

  const interpret = useMutation({
    mutationFn: interpretRequest,
    onSuccess: (answer) => {
      setReading(answer);
    },
  });

  const photos = useInfiniteQuery({
    queryKey: ["photos", submitted],
    queryFn: ({ pageParam, signal }) => searchPhotos(submitted, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

  const results: Photo[] = photos.data?.pages.flatMap((page) => page.photos) ?? [];
  const photosError = photos.error instanceof ApiError ? photos.error.message : "Could not load photos.";

  const handleSubmit = (text: string) => {
    if (mode === "keywords") {
      setReading(null);
      setSubmitted(keywordFilters(text));
      return;
    }
    setReading(null);
    interpret.mutate(text);
  };

  const handleModeChange = (next: SearchMode) => {
    setMode(next);
    setReading(null);
  };

  const handleDownload = async (photo: Photo) => {
    const url = await requestDownloadUrl(photo.id);
    openDownload(url, photo.id);
  };

  return (
    <main>
      <ThemeToggle />
      <SearchForm
        mode={mode}
        onModeChange={handleModeChange}
        isBusy={interpret.isPending}
        onSubmit={handleSubmit}
      />

      {interpret.isError && (
        <p className="error" role="alert">
          {interpret.error instanceof ApiError ? interpret.error.message : "Could not read the request."}
        </p>
      )}

      {reading && (
        <section className="reading" aria-live="polite">
          <p>{reading.explanation}</p>
          <p className="reading-source">
            {readingSource(reading)}
            {reading.cached ? " Saved from a recent reading." : ""}
          </p>
          <FilterChips
            filters={reading.filters}
            onChange={(filters) => {
              setReading({ ...reading, filters });
            }}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSubmitted(reading.filters);
            }}
          >
            search with these filters
          </button>
        </section>
      )}

      <Gallery
        isPending={photos.isPending}
        isError={photos.isError}
        errorMessage={photosError}
        photos={results}
        hasMore={photos.hasNextPage}
        isLoadingMore={photos.isFetchingNextPage}
        onLoadMore={() => void photos.fetchNextPage()}
        onRetry={() => void photos.refetch()}
        onDownload={handleDownload}
      />
    </main>
  );
}

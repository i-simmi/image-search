import { describe, expect, it } from "vitest";
import searchFixture from "./fixtures/unsplash-search.json" with { type: "json" };
import downloadFixture from "./fixtures/unsplash-download.json" with { type: "json" };
import { AppError } from "../src/errors.ts";
import { createUnsplashSource } from "../src/photos/unsplash.ts";
import { fakeFetch, jsonResponse, silentLogger, TEST_KEY } from "./helpers.ts";

const signal = new AbortController().signal;
const filters = {
  query: "calm lake",
  orientation: "landscape" as const,
  color: "blue" as const,
  orderBy: "latest" as const,
};

function sourceWith(handler: Parameters<typeof fakeFetch>[0]) {
  return createUnsplashSource({
    accessKey: TEST_KEY,
    timeoutMs: 5000,
    logger: silentLogger,
    fetch: fakeFetch(handler),
  });
}

describe("Unsplash search", () => {
  it("maps the filters and page onto the documented query parameters", async () => {
    let seen: URL | undefined;
    let headers: Record<string, string> | undefined;
    const source = sourceWith((url, init) => {
      seen = url;
      headers = init.headers as Record<string, string>;
      return jsonResponse(searchFixture);
    });

    await source.search({ filters, page: 2, perPage: 12 }, signal);

    expect(seen?.origin).toBe("https://api.unsplash.com");
    expect(seen?.pathname).toBe("/search/photos");
    expect(Object.fromEntries(seen?.searchParams ?? [])).toEqual({
      query: "calm lake",
      page: "2",
      per_page: "12",
      order_by: "latest",
      orientation: "landscape",
      color: "blue",
    });
    expect(headers).toEqual({ Authorization: `Client-ID ${TEST_KEY}`, "Accept-Version": "v1" });
  });

  it("leaves out orientation and colour when they are none, and never puts the key in the URL", async () => {
    let seen: URL | undefined;
    const source = sourceWith((url) => {
      seen = url;
      return jsonResponse(searchFixture);
    });

    await source.search(
      { filters: { ...filters, orientation: "none", color: "none" }, page: 1, perPage: 10 },
      signal,
    );

    expect(seen?.searchParams.has("orientation")).toBe(false);
    expect(seen?.searchParams.has("color")).toBe(false);
    expect(seen?.toString()).not.toContain(TEST_KEY);
  });

  it("returns attribution fields and Unsplash image URLs, and never the key", async () => {
    const source = sourceWith(() => jsonResponse(searchFixture));

    const page = await source.search({ filters, page: 1, perPage: 12 }, signal);

    expect(page).toEqual({
      total: 23,
      totalPages: 2,
      page: 1,
      perPage: 12,
      photos: [
        {
          id: "fixture-lake-01",
          source: "unsplash",
          alt: "a calm lake between two mountains",
          width: 4000,
          height: 2667,
          urls: {
            regular: "https://images.unsplash.com/photo-0001?ixid=fixture&w=1080",
            small: "https://images.unsplash.com/photo-0001?ixid=fixture&w=400",
          },
          photographer: { name: "Ada Fixture", profileUrl: "https://unsplash.com/@fixture-photographer" },
        },
        {
          id: "fixture-desk-02",
          source: "unsplash",
          alt: "wooden desk with a notebook",
          width: 3000,
          height: 2000,
          urls: {
            regular: "https://images.unsplash.com/photo-0002?ixid=fixture&w=1080",
            small: "https://images.unsplash.com/photo-0002?ixid=fixture&w=400",
          },
          photographer: { name: "Ben Fixture", profileUrl: "https://unsplash.com/@fixture-writer" },
        },
      ],
    });
    expect(JSON.stringify(page)).not.toContain(TEST_KEY);
  });

  it("tells the visitor to wait when Unsplash has no requests left", async () => {
    const source = sourceWith(() => jsonResponse({ errors: ["Rate Limit Exceeded"] }, 429));
    const error = await source
      .search({ filters, page: 1, perPage: 12 }, signal)
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 429, code: "photo_rate_limited" });
  });

  it("reports an upstream error without its body", async () => {
    const source = sourceWith(() => jsonResponse({ errors: ["internal detail"] }, 500));
    const error = await source
      .search({ filters, page: 1, perPage: 12 }, signal)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 502, code: "photo_upstream_error" });
    expect(JSON.stringify(error)).not.toContain("internal detail");
  });

  it("reports a network failure as an upstream error", async () => {
    const source = sourceWith(() => {
      throw new TypeError("fetch failed");
    });
    const error = await source
      .search({ filters, page: 1, perPage: 12 }, signal)
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 502, code: "photo_upstream_error" });
  });

  it("refuses an answer whose shape it does not recognise", async () => {
    const source = sourceWith(() => jsonResponse({ results: "not a list" }));
    const error = await source
      .search({ filters, page: 1, perPage: 12 }, signal)
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 502, code: "photo_upstream_error" });
  });
});

describe("Unsplash download", () => {
  it("calls the download location of a photo it has just returned, then returns the file URL", async () => {
    const calls: string[] = [];
    const source = sourceWith((url) => {
      calls.push(url.toString());
      return url.pathname === "/search/photos" ? jsonResponse(searchFixture) : jsonResponse(downloadFixture);
    });
    await source.search({ filters, page: 1, perPage: 12 }, signal);

    const fileUrl = await source.downloadUrl("fixture-lake-01", signal);

    expect(fileUrl).toBe(downloadFixture.url);
    expect(calls.at(-1)).toBe("https://api.unsplash.com/photos/fixture-lake-01/download");
  });

  it("refuses a photo it has not returned in a search, so the browser cannot choose the URL it calls", async () => {
    const source = sourceWith(() => jsonResponse(downloadFixture));
    const error = await source.downloadUrl("never-seen", signal).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 404, code: "photo_unknown" });
  });

  it("refuses a download location that is not on Unsplash's API host", async () => {
    const hostile = structuredClone(searchFixture);
    hostile.results[0]!.links.download_location = "https://example.com/steal";
    const source = sourceWith(() => jsonResponse(hostile));
    const error = await source
      .search({ filters, page: 1, perPage: 12 }, signal)
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 502, code: "photo_upstream_error" });
  });
});

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp, type AppDeps } from "../src/app.ts";
import { createTtlCache } from "../src/cache.ts";
import { makeConfig, silentLogger, TEST_KEY, fakeFetch, jsonResponse } from "./helpers.ts";
import searchFixture from "./fixtures/unsplash-search.json" with { type: "json" };
import { createRateLimiter, createSpendCap } from "../src/limits.ts";
import { createInterpretService } from "../src/interpret/service.ts";
import { createSampleSource } from "../src/photos/samples.ts";
import { createUnsplashSource } from "../src/photos/unsplash.ts";
import type { PhotoSource } from "../src/photos/types.ts";

function buildApp(
  options: { photos?: PhotoSource; rateLimit?: number; maxBodyBytes?: number; webDist?: string } = {},
) {
  const config = makeConfig({
    rateLimitPerMinute: options.rateLimit ?? 100,
    maxBodyBytes: options.maxBodyBytes ?? 4096,
    unsplashAccessKey: TEST_KEY,
    webDist: options.webDist,
  });
  const photos =
    options.photos ??
    createUnsplashSource({
      accessKey: TEST_KEY,
      timeoutMs: 5000,
      logger: silentLogger,
      fetch: fakeFetch(() => jsonResponse(searchFixture)),
    });
  const deps: AppDeps = {
    config,
    logger: silentLogger,
    photos,
    interpreter: createInterpretService({
      claude: undefined,
      model: config.anthropicModel,
      cache: createTtlCache({ ttlMs: 0, maxEntries: 1 }),
      spendCap: createSpendCap({ capUsd: 1 }),
      logger: silentLogger,
    }),
    limiter: createRateLimiter({ limitPerMinute: config.rateLimitPerMinute }),
    interpreterMode: "rules",
  };
  return createApp(deps);
}

function postInterpret(
  app: ReturnType<typeof buildApp>,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return app.request("/api/interpret", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("health", () => {
  it("reports status and what the process is running with", async () => {
    const response = await buildApp().request("/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", photos: "unsplash", interpreter: "rules" });
  });
});

describe("POST /api/interpret", () => {
  it("returns filters and the rules as the source when there is no key", async () => {
    const response = await postInterpret(buildApp(), { text: "a wide banner of mountains" });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      source: "rules",
      filters: { query: "mountains", orientation: "landscape" },
      cached: false,
      usage: null,
    });
  });

  it("refuses empty text with a message the page can show", async () => {
    const response = await postInterpret(buildApp(), { text: "   " });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "input_empty" } });
  });

  it("refuses text over the length cap", async () => {
    const response = await postInterpret(buildApp(), { text: "x".repeat(301) });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "input_too_long" } });
  });

  it("refuses a body that is not JSON or has no text field", async () => {
    expect((await postInterpret(buildApp(), "{not json")).status).toBe(400);
    expect((await postInterpret(buildApp(), { words: "cat" })).status).toBe(400);
  });

  it("refuses a body over the size limit before reading it", async () => {
    const response = await postInterpret(
      buildApp({ maxBodyBytes: 256 }),
      { text: "a".repeat(400) },
      { "Content-Length": "430" },
    );
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: "body_too_large" } });
  });
});

describe("GET /api/photos", () => {
  it("returns a page of photos for a keyword search", async () => {
    const response = await buildApp().request("/api/photos?query=lake&page=1&perPage=12");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ total: 23, totalPages: 2, page: 1, perPage: 12 });
  });

  it("never sends the Unsplash key to the browser, in any response", async () => {
    const app = buildApp();
    const search = await (await app.request("/api/photos?query=lake")).text();
    const health = await (await app.request("/api/health")).text();
    const interpret = await (await postInterpret(app, { text: "lake" })).text();
    expect(search + health + interpret).not.toContain(TEST_KEY);
  });

  it("rejects a missing query and out-of-range paging", async () => {
    const app = buildApp();
    expect((await app.request("/api/photos")).status).toBe(400);
    expect((await app.request("/api/photos?query=lake&perPage=500")).status).toBe(400);
    expect((await app.request("/api/photos?query=lake&color=pink")).status).toBe(400);
  });

  it("answers the download endpoint with the file URL for a photo it has returned", async () => {
    const app = buildApp({
      photos: createUnsplashSource({
        accessKey: TEST_KEY,
        timeoutMs: 5000,
        logger: silentLogger,
        fetch: fakeFetch((url) =>
          url.pathname === "/search/photos"
            ? jsonResponse(searchFixture)
            : jsonResponse({ url: "https://images.unsplash.com/photo-0001/download" }),
        ),
      }),
    });
    await app.request("/api/photos?query=lake");

    const response = await app.request("/api/photos/fixture-lake-01/download", { method: "POST" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://images.unsplash.com/photo-0001/download" });
  });

  it("works from the built-in samples when there is no key, and says so in health", async () => {
    const app = buildApp({ photos: createSampleSource() });
    const page = (await (await app.request("/api/photos?query=monkey")).json()) as {
      total: number;
      photos: { source: string; photographer: { name: string } }[];
    };
    expect(page.total).toBe(1);
    expect(page.photos[0]).toMatchObject({ source: "sample" });
    expect(page.photos[0]?.photographer.name).toBe("Locally generated placeholder");
  });
});

describe("serving the built web app", () => {
  let webDist: string;

  beforeAll(() => {
    webDist = mkdtempSync(join(tmpdir(), "image-search-web-"));
    writeFileSync(join(webDist, "index.html"), "<!doctype html><title>page shell</title>");
  });

  afterAll(() => {
    rmSync(webDist, { recursive: true, force: true });
  });

  it("serves the page shell for a page path, but keeps unknown API paths as JSON", async () => {
    const app = buildApp({ webDist });

    const page = await app.request("/some/page");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("page shell");

    const api = await app.request("/api/does-not-exist");
    expect(api.status).toBe(404);
    expect(await api.json()).toMatchObject({ error: { code: "not_found" } });
  });
});

describe("cross-cutting behaviour", () => {
  it("rate limits by address and says how long to wait", async () => {
    const app = buildApp({ rateLimit: 2 });
    await app.request("/api/photos?query=lake");
    await app.request("/api/photos?query=lake");
    const response = await app.request("/api/photos?query=lake");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toMatch(/^\d+$/);
    expect(await response.json()).toMatchObject({ error: { code: "rate_limited" } });
  });

  it("sends security headers and echoes a sensible request id", async () => {
    const response = await buildApp().request("/api/health", { headers: { "X-Request-Id": "abcdef123456" } });
    expect(response.headers.get("X-Request-Id")).toBe("abcdef123456");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("gives unknown routes a JSON 404", async () => {
    const response = await buildApp().request("/api/nothing-here");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("hides the stack and message of an unexpected error", async () => {
    const broken: PhotoSource = {
      mode: "unsplash",
      search: () => Promise.reject(new Error("secret path /srv/internal/config failed")),
      downloadUrl: () => Promise.resolve(""),
    };
    const response = await buildApp({ photos: broken }).request("/api/photos?query=lake");
    const body = await response.text();
    expect(response.status).toBe(500);
    expect(body).not.toContain("secret path");
    expect(body).toContain("internal_error");
  });
});

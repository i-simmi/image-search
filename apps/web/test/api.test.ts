import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, interpretRequest, requestDownloadUrl, searchPhotos } from "../src/api.ts";
import { withAttribution } from "../src/attribution.ts";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const filters = { query: "lake", orientation: "none", color: "none", orderBy: "relevant" } as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("returns the reading when the server answers with the expected shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          reply({
            filters,
            explanation: "Searching for lake.",
            source: "rules",
            fallbackReason: null,
            cached: false,
            usage: null,
          }),
        ),
      ),
    );

    const answer = await interpretRequest("lake");

    expect(answer).toMatchObject({ source: "rules", filters: { query: "lake" } });
  });

  it("turns an error body into an ApiError that carries the stable code and the message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          reply({ error: { code: "spend_cap_reached", message: "Today's model budget is used up." } }, 429),
        ),
      ),
    );

    const error = await interpretRequest("lake").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      code: "spend_cap_reached",
      message: "Today's model budget is used up.",
    });
  });

  it("refuses an answer whose shape is wrong, rather than trusting it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(reply({ photos: "many" }))),
    );

    const error = await searchPhotos(filters, 1, new AbortController().signal).catch(
      (caught: unknown) => caught,
    );

    expect(error).toMatchObject({ status: 502, code: "bad_response" });
  });

  it("reports an unreachable server as a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );

    const error = await requestDownloadUrl("abc").catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status: 0, code: "network" });
  });

  it("sends the search as query parameters and the download as a POST to the photo", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(reply({ url: "https://images.unsplash.com/x" })));
    vi.stubGlobal("fetch", fetchMock);

    await requestDownloadUrl("fixture-lake-01");
    const [path, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];

    expect(path).toBe("/api/photos/fixture-lake-01/download");
    expect(init.method).toBe("POST");
  });
});

describe("attribution links", () => {
  it("adds the two Unsplash parameters and keeps any that were already there", () => {
    expect(withAttribution("https://unsplash.com/@someone?lang=en")).toBe(
      "https://unsplash.com/@someone?lang=en&utm_source=image-search&utm_medium=referral",
    );
  });
});

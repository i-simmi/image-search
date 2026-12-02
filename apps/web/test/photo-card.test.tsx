import type { Photo } from "@image-search/shared";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PhotoCard } from "../src/components/PhotoCard.tsx";

afterEach(cleanup);

const unsplashPhoto: Photo = {
  id: "fixture-lake-01",
  source: "unsplash",
  alt: "a calm lake between two mountains",
  width: 4000,
  height: 2667,
  urls: {
    regular: "https://images.unsplash.com/photo-0001?w=1080",
    small: "https://images.unsplash.com/photo-0001?w=400",
  },
  photographer: { name: "Ada Fixture", profileUrl: "https://unsplash.com/@fixture-photographer" },
};

const samplePhoto: Photo = {
  ...unsplashPhoto,
  id: "sample-lake",
  source: "sample",
  photographer: { name: "Locally generated placeholder", profileUrl: "" },
};

describe("PhotoCard attribution", () => {
  it("credits the photographer and Unsplash with links that carry the utm parameters", () => {
    render(<PhotoCard photo={unsplashPhoto} onDownload={() => Promise.resolve()} />);

    const photographer = screen.getByRole("link", { name: "Ada Fixture" });
    const unsplash = screen.getByRole("link", { name: "Unsplash" });

    expect(photographer.getAttribute("href")).toBe(
      "https://unsplash.com/@fixture-photographer?utm_source=image-search&utm_medium=referral",
    );
    expect(unsplash.getAttribute("href")).toBe(
      "https://unsplash.com/?utm_source=image-search&utm_medium=referral",
    );
    expect(photographer.getAttribute("target")).toBe("_blank");
  });

  it("uses Unsplash's image URL directly and gives it the description as alt text", () => {
    render(<PhotoCard photo={unsplashPhoto} onDownload={() => Promise.resolve()} />);
    const image = screen.getByRole("img", { name: "a calm lake between two mountains" });
    expect(image.getAttribute("src")).toBe("https://images.unsplash.com/photo-0001?w=1080");
  });

  it("does not credit anyone for a locally generated placeholder", () => {
    render(<PhotoCard photo={samplePhoto} onDownload={() => Promise.resolve()} />);
    expect(screen.queryByRole("link", { name: "Unsplash" })).toBeNull();
    expect(screen.getByText("Placeholder made by the app, not a photograph.")).toBeTruthy();
  });
});

describe("PhotoCard download", () => {
  it("asks for the download when the button is pressed", async () => {
    const onDownload = vi.fn(() => Promise.resolve());
    render(<PhotoCard photo={unsplashPhoto} onDownload={onDownload} />);

    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    await waitFor(() => {
      expect(onDownload).toHaveBeenCalledWith(unsplashPhoto);
    });
  });

  it("says when the download could not start", async () => {
    const onDownload = vi.fn(() => Promise.reject(new Error("offline")));
    render(<PhotoCard photo={unsplashPhoto} onDownload={onDownload} />);

    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    expect((await screen.findByRole("alert")).textContent).toBe("The download could not start. Try again.");
  });
});

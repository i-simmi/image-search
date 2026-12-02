import type { Photo } from "@image-search/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Gallery } from "../src/components/Gallery.tsx";

afterEach(cleanup);

const photo: Photo = {
  id: "fixture-desk-02",
  source: "unsplash",
  alt: "wooden desk",
  width: 3000,
  height: 2000,
  urls: {
    regular: "https://images.unsplash.com/photo-0002",
    small: "https://images.unsplash.com/photo-0002",
  },
  photographer: { name: "Ben Fixture", profileUrl: "https://unsplash.com/@fixture-writer" },
};

const base = {
  isPending: false,
  isError: false,
  errorMessage: undefined,
  photos: [photo],
  hasMore: false,
  isLoadingMore: false,
  onLoadMore: () => undefined,
  onRetry: () => undefined,
  onDownload: () => Promise.resolve(),
};

describe("Gallery states", () => {
  it("says it is loading while the first page is on its way", () => {
    render(<Gallery {...base} isPending photos={[]} />);
    expect(screen.getByRole("status").textContent).toBe("Loading photos...");
  });

  it("shows the message and a retry button when the search fails", () => {
    const onRetry = vi.fn();
    render(
      <Gallery
        {...base}
        isError
        errorMessage="Unsplash has no requests left for now."
        photos={[]}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe("Unsplash has no requests left for now.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("explains an empty result and suggests what to change", () => {
    render(<Gallery {...base} photos={[]} />);
    expect(screen.getByRole("status").textContent).toBe(
      "No photos matched. Try fewer words, or remove a filter.",
    );
  });

  it("offers load more only when there is another page, and calls it when pressed", () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(<Gallery {...base} onLoadMore={onLoadMore} />);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

    rerender(<Gallery {...base} hasMore onLoadMore={onLoadMore} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it("disables load more while the next page is loading", () => {
    render(<Gallery {...base} hasMore isLoadingMore />);
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Loading..." });
    expect(button.disabled).toBe(true);
  });

  it("shows each photo with its attribution", () => {
    render(<Gallery {...base} />);
    expect(screen.getByRole("link", { name: "Ben Fixture" })).toBeTruthy();
  });
});

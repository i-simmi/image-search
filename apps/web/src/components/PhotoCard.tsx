import type { Photo } from "@image-search/shared";
import { useState } from "react";
import { UNSPLASH_HOME, withAttribution } from "../attribution.ts";

interface PhotoCardProps {
  photo: Photo;
  onDownload: (photo: Photo) => Promise<void>;
}

/** One photo with the attribution Unsplash requires. Sample placeholders say so instead of crediting anyone. */
export function PhotoCard({ photo, onDownload }: PhotoCardProps) {
  const [status, setStatus] = useState<"idle" | "working" | "failed">("idle");

  const handleDownload = async () => {
    setStatus("working");
    try {
      await onDownload(photo);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <figure className="photo-card">
      <img className="img" src={photo.urls.regular} alt={photo.alt || "Photo"} loading="lazy" />
      <figcaption>
        {photo.source === "unsplash" ? (
          <p className="attribution">
            Photo by{" "}
            <a
              href={withAttribution(photo.photographer.profileUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {photo.photographer.name}
            </a>{" "}
            on{" "}
            <a href={withAttribution(UNSPLASH_HOME)} target="_blank" rel="noopener noreferrer">
              Unsplash
            </a>
          </p>
        ) : (
          <p className="attribution">Placeholder made by the app, not a photograph.</p>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => void handleDownload()}
          disabled={status === "working"}
        >
          {status === "working" ? "Starting download" : "Download"}
        </button>
        {status === "failed" && (
          <p className="error" role="alert">
            The download could not start. Try again.
          </p>
        )}
      </figcaption>
    </figure>
  );
}

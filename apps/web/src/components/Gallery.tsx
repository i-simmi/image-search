import type { Photo } from "@image-search/shared";
import { PhotoCard } from "./PhotoCard.tsx";

interface GalleryProps {
  isPending: boolean;
  isError: boolean;
  errorMessage: string | undefined;
  photos: Photo[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  onDownload: (photo: Photo) => Promise<void>;
}

/** Results area: loading, error and empty states, the photo grid, and "load more". */
export function Gallery(props: GalleryProps) {
  if (props.isPending) {
    return (
      <section className="image-container" role="status">
        <h2 className="status">Loading photos...</h2>
      </section>
    );
  }
  if (props.isError) {
    return (
      <section className="image-container">
        <p className="error" role="alert">
          {props.errorMessage ?? "Something went wrong."}
        </p>
        <button type="button" className="btn" onClick={props.onRetry}>
          Try again
        </button>
      </section>
    );
  }
  if (props.photos.length === 0) {
    return (
      <section className="image-container" role="status">
        <h2 className="status">No photos matched. Try fewer words, or remove a filter.</h2>
      </section>
    );
  }
  return (
    <>
      <section className="image-container" aria-label="Photos">
        {props.photos.map((photo) => (
          <PhotoCard key={photo.id} photo={photo} onDownload={props.onDownload} />
        ))}
      </section>
      {props.hasMore && (
        <div className="load-more">
          <button type="button" className="btn" onClick={props.onLoadMore} disabled={props.isLoadingMore}>
            {props.isLoadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}

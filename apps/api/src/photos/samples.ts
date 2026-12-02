import type { Color, Orientation, Photo, PhotoPage } from "@image-search/shared";
import { AppError } from "../errors.ts";
import type { PhotoSearch, PhotoSource } from "./types.ts";

/*
 * Offline photos for a demo without an Unsplash key. They are not photographs: each one is a gradient
 * with its name on it, drawn by this file when the server starts. Nothing is downloaded.
 */

interface SampleDefinition {
  id: string;
  title: string;
  tags: string[];
  orientation: Exclude<Orientation, "none">;
  color: Color;
  from: string;
  to: string;
}

const SAMPLES: readonly SampleDefinition[] = [
  {
    id: "sample-lake",
    title: "Mountain lake",
    tags: ["mountains", "lake", "travel"],
    orientation: "landscape",
    color: "blue",
    from: "#1d4e89",
    to: "#7fb3d5",
  },
  {
    id: "sample-yoga",
    title: "Yoga studio",
    tags: ["yoga", "studio", "calm", "wellness"],
    orientation: "portrait",
    color: "green",
    from: "#cfe8d5",
    to: "#7aa88a",
  },
  {
    id: "sample-street",
    title: "Street at night",
    tags: ["street", "night", "city", "photography"],
    orientation: "landscape",
    color: "black_and_white",
    from: "#222222",
    to: "#999999",
  },
  {
    id: "sample-monkey",
    title: "Monkey in a tree",
    tags: ["monkey", "animal", "jungle"],
    orientation: "squarish",
    color: "orange",
    from: "#c77d3a",
    to: "#6b3e1d",
  },
  {
    id: "sample-forest",
    title: "Forest path",
    tags: ["forest", "path", "nature", "travel"],
    orientation: "portrait",
    color: "green",
    from: "#3c6e47",
    to: "#a7c7a0",
  },
  {
    id: "sample-coffee",
    title: "Morning coffee",
    tags: ["coffee", "cafe", "morning"],
    orientation: "squarish",
    color: "orange",
    from: "#e0b77a",
    to: "#6f4a2a",
  },
  {
    id: "sample-dunes",
    title: "Desert dunes",
    tags: ["desert", "dunes", "travel", "banner"],
    orientation: "landscape",
    color: "yellow",
    from: "#f4d35e",
    to: "#c58b2b",
  },
  {
    id: "sample-skyline",
    title: "City skyline",
    tags: ["city", "skyline", "sunset"],
    orientation: "landscape",
    color: "purple",
    from: "#4b2c6f",
    to: "#c592d6",
  },
  {
    id: "sample-room",
    title: "Minimal room",
    tags: ["interior", "room", "minimal"],
    orientation: "portrait",
    color: "white",
    from: "#f5f5f5",
    to: "#cfcfcf",
  },
  {
    id: "sample-poppies",
    title: "Red poppies",
    tags: ["flowers", "poppies", "garden"],
    orientation: "squarish",
    color: "red",
    from: "#b3261e",
    to: "#f28b82",
  },
  {
    id: "sample-ocean",
    title: "Teal ocean",
    tags: ["ocean", "waves", "sea"],
    orientation: "landscape",
    color: "teal",
    from: "#0b6e6e",
    to: "#7fd1c7",
  },
];

const SIZES: Record<SampleDefinition["orientation"], { width: number; height: number }> = {
  landscape: { width: 1200, height: 800 },
  portrait: { width: 800, height: 1200 },
  squarish: { width: 1000, height: 1000 },
};

function placeholderUrl(sample: SampleDefinition, width: number, height: number): string {
  const label = Math.round(width / 18);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0" stop-color="${sample.from}"/><stop offset="1" stop-color="${sample.to}"/></linearGradient></defs>`,
    `<rect width="100%" height="100%" fill="url(#g)"/>`,
    `<text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="${label}" fill="#ffffff">${sample.title}</text>`,
    `</svg>`,
  ].join("");
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

interface SamplePhoto {
  sample: SampleDefinition;
  photo: Photo;
}

const SAMPLE_PHOTOS: readonly SamplePhoto[] = SAMPLES.map((sample) => {
  const { width, height } = SIZES[sample.orientation];
  const url = placeholderUrl(sample, width, height);
  return {
    sample,
    photo: {
      id: sample.id,
      source: "sample",
      alt: sample.title,
      width,
      height,
      urls: { regular: url, small: url },
      photographer: { name: "Locally generated placeholder", profileUrl: "" },
    },
  };
});

/** Keeps a sample when every filter it is asked for matches and one query word appears in its tags. */
function matches(sample: SampleDefinition, search: PhotoSearch): boolean {
  const { orientation, color, query } = search.filters;
  if (orientation !== "none" && sample.orientation !== orientation) return false;
  if (color !== "none" && sample.color !== color) return false;
  const words = query
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length > 2);
  return words.some((word) => sample.tags.some((tag) => tag.includes(word)));
}

export function createSampleSource(): PhotoSource {
  return {
    mode: "samples",

    search(search) {
      const matching = SAMPLE_PHOTOS.filter(({ sample }) => matches(sample, search)).map(
        ({ photo }) => photo,
      );
      const start = (search.page - 1) * search.perPage;
      const page: PhotoPage = {
        total: matching.length,
        totalPages: Math.ceil(matching.length / search.perPage),
        page: search.page,
        perPage: search.perPage,
        photos: matching.slice(start, start + search.perPage),
      };
      return Promise.resolve(page);
    },

    downloadUrl(photoId) {
      const found = SAMPLE_PHOTOS.find(({ photo }) => photo.id === photoId);
      if (!found) {
        return Promise.reject(
          new AppError(404, "photo_unknown", "Search for this photo again, then download it."),
        );
      }
      return Promise.resolve(found.photo.urls.regular);
    },
  };
}

/** Name sent to Unsplash in attribution links (utm_source). */
export const APP_NAME = "image-search";

/** Orientation values Unsplash accepts; `none` means the parameter is left out. */
export const ORIENTATIONS = ["landscape", "portrait", "squarish", "none"] as const;

/** Colour values Unsplash accepts; `none` means the parameter is left out. */
export const COLORS = [
  "none",
  "black_and_white",
  "black",
  "white",
  "yellow",
  "orange",
  "red",
  "purple",
  "magenta",
  "green",
  "teal",
  "blue",
] as const;

export const ORDER_BY = ["relevant", "latest"] as const;

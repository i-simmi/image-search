import type { SearchFilters } from "@image-search/shared";

/**
 * The offline reading of a plain-language request. It is a set of word rules, not a language model:
 * it works with no key, in tests and in CI, and it is the fallback when the model refuses or fails.
 */

export interface Interpretation {
  filters: SearchFilters;
  explanation: string;
}

type Orientation = SearchFilters["orientation"];
type Color = SearchFilters["color"];

const MONOCHROME = /\b(black\s*(and|&)\s*white|b\s*&\s*w|monochrome|grayscale|greyscale)\b/g;

// Checked in this order; the first list with a word in the text wins.
const ORIENTATION_CUES: ReadonlyArray<readonly [Orientation, RegExp]> = [
  ["landscape", /\b(banners?|wide|widescreen|headers?|heroes?|hero|panorama|panoramic|landscapes?)\b/],
  ["portrait", /\b(portraits?|phones?|wallpapers?|tall|vertical|upright|stories|story)\b/],
  ["squarish", /\b(squares?|squarish|avatars?|thumbnails?|profile)\b/],
];

// Each colour name is matched as a whole word, with a few plain synonyms.
const COLOR_CUES: ReadonlyArray<readonly [Color, RegExp]> = [
  ["black", /\bblack\b/],
  ["white", /\bwhite\b/],
  ["yellow", /\byellows?\b/],
  ["orange", /\boranges?\b/],
  ["red", /\breds?\b/],
  ["purple", /\b(purples?|violets?)\b/],
  ["magenta", /\b(magentas?|pinks?)\b/],
  ["green", /\b(greens?|sage|mint|olive)\b/],
  ["teal", /\b(teals?|turquoise)\b/],
  ["blue", /\b(blues?|navy)\b/],
];

const ORDER_CUE = /\b(latest|newest|new|recent|just posted)\b/;

// Words that carry no search meaning on their own. Cue words are removed too, below.
const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "for",
  "of",
  "in",
  "on",
  "at",
  "with",
  "and",
  "or",
  "to",
  "some",
  "my",
  "our",
  "your",
  "soft",
  "photo",
  "photos",
  "picture",
  "pictures",
  "image",
  "images",
  "shot",
  "shots",
]);

const MAX_QUERY_LENGTH = 100;

function firstMatch<T>(text: string, cues: ReadonlyArray<readonly [T, RegExp]>): T | undefined {
  return cues.find(([, pattern]) => pattern.test(text))?.[0];
}

/** The colour whose word appears earliest in the text, so "blue to orange" reads as blue. */
function earliestColor(text: string): Color {
  let best: { color: Color; index: number } | undefined;
  for (const [color, pattern] of COLOR_CUES) {
    const match = pattern.exec(text);
    if (match && (best === undefined || match.index < best.index)) {
      best = { color, index: match.index };
    }
  }
  return best?.color ?? "none";
}

/** Tokens that are instructions about the photo, not what it shows. They are dropped from the keywords. */
function isCueOrStop(token: string): boolean {
  if (STOP_WORDS.has(token) || ORDER_CUE.test(token)) return true;
  return [...ORIENTATION_CUES, ...COLOR_CUES].some(([, pattern]) => pattern.test(token));
}

const LABELS: Record<Orientation, string> = {
  landscape: "landscape orientation",
  portrait: "portrait orientation",
  squarish: "square crop",
  none: "",
};

/** Reads a plain-language request into search filters using word rules. */
export function interpretWithRules(text: string): Interpretation {
  const cleaned = text.toLowerCase().replace(/\s+/g, " ").trim();
  const monochrome = MONOCHROME.test(cleaned);
  MONOCHROME.lastIndex = 0;
  const withoutMonochrome = cleaned.replace(MONOCHROME, " ");

  const color: Color = monochrome ? "black_and_white" : earliestColor(withoutMonochrome);
  const orientation: Orientation = firstMatch(withoutMonochrome, ORIENTATION_CUES) ?? "none";
  const orderBy = ORDER_CUE.test(withoutMonochrome) ? "latest" : "relevant";

  const tokens = withoutMonochrome
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(" ")
    .filter((token) => token.length > 0 && !isCueOrStop(token));
  const keywords = tokens.join(" ").slice(0, MAX_QUERY_LENGTH).trim();
  // If every word was an instruction ("black and white"), the request itself is the best search.
  const query = keywords || text.trim().slice(0, MAX_QUERY_LENGTH);

  const parts = [`Searching for "${query}"`];
  if (orientation !== "none") parts.push(LABELS[orientation]);
  if (color === "black_and_white") parts.push("in black and white");
  else if (color !== "none") parts.push(`in ${color} tones`);
  parts.push(orderBy === "latest" ? "newest first" : "most relevant first");

  return {
    filters: { query, orientation, color, orderBy },
    explanation: `${parts.join(", ")}.`,
  };
}

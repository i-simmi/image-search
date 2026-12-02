import { APP_NAME } from "@image-search/shared";

export const UNSPLASH_HOME = "https://unsplash.com/";

/**
 * Unsplash asks that links back to it carry utm_source (the app's name) and utm_medium=referral.
 * The guideline is at http://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines.
 */
export function withAttribution(url: string): string {
  const link = new URL(url);
  link.searchParams.set("utm_source", APP_NAME);
  link.searchParams.set("utm_medium", "referral");
  return link.toString();
}

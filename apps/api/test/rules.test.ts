import { describe, expect, it } from "vitest";
import { interpretWithRules } from "../src/interpret/rules.ts";

describe("offline rules", () => {
  it.each([
    {
      text: "calm portrait photos for a yoga studio website, soft greens",
      expected: {
        query: "calm yoga studio website",
        orientation: "portrait",
        color: "green",
        orderBy: "relevant",
      },
    },
    {
      text: "black and white street photography at night",
      expected: {
        query: "street photography night",
        orientation: "none",
        color: "black_and_white",
        orderBy: "relevant",
      },
    },
    {
      text: "a wide banner of mountains for a travel blog header",
      expected: {
        query: "mountains travel blog",
        orientation: "landscape",
        color: "none",
        orderBy: "relevant",
      },
    },
    {
      text: "monochrome portraits of old fishermen",
      expected: {
        query: "old fishermen",
        orientation: "portrait",
        color: "black_and_white",
        orderBy: "relevant",
      },
    },
    {
      text: "latest phone wallpaper of the sea",
      expected: { query: "sea", orientation: "portrait", color: "none", orderBy: "latest" },
    },
    {
      text: "square avatar with a blue background",
      expected: { query: "background", orientation: "squarish", color: "blue", orderBy: "relevant" },
    },
  ])("reads $text", ({ text, expected }) => {
    expect(interpretWithRules(text).filters).toEqual(expected);
  });

  it("keeps the whole request as the query when every word is an instruction", () => {
    expect(interpretWithRules("black and white").filters.query).toBe("black and white");
  });

  it("names the first colour in the sentence when two are given", () => {
    expect(interpretWithRules("orange and blue sky").filters.color).toBe("orange");
  });

  it("explains the reading in one sentence that repeats the filters in plain words", () => {
    const { explanation } = interpretWithRules("calm portrait photos of mountains, soft greens");
    expect(explanation).toBe(
      'Searching for "calm mountains", portrait orientation, in green tones, most relevant first.',
    );
  });

  it("leaves a plain keyword search alone", () => {
    expect(interpretWithRules("cat").filters).toEqual({
      query: "cat",
      orientation: "none",
      color: "none",
      orderBy: "relevant",
    });
  });
});

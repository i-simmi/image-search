import { useState, type SubmitEvent } from "react";

export type SearchMode = "keywords" | "describe";

interface SearchFormProps {
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  isBusy: boolean;
  onSubmit: (text: string) => void;
}

const PLACEHOLDERS: Record<SearchMode, string> = {
  keywords: "cat",
  describe: "calm portrait photos for a yoga studio website, soft greens",
};

/** The search box, with a switch between keyword search and "describe it". */
export function SearchForm({ mode, onModeChange, isBusy, onSubmit }: SearchFormProps) {
  const [text, setText] = useState("");

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed) onSubmit(trimmed);
  };

  return (
    <section>
      <h1 className="title">image search</h1>
      <div className="mode-switch" role="group" aria-label="Search mode">
        <button
          type="button"
          className="btn"
          aria-pressed={mode === "keywords"}
          onClick={() => {
            onModeChange("keywords");
          }}
        >
          keywords
        </button>
        <button
          type="button"
          className="btn"
          aria-pressed={mode === "describe"}
          onClick={() => {
            onModeChange("describe");
          }}
        >
          describe it
        </button>
      </div>
      <form className="search-form" onSubmit={handleSubmit}>
        <label htmlFor="search-text" className="visually-hidden">
          {mode === "keywords" ? "Search word" : "Describe the photo you need"}
        </label>
        <input
          id="search-text"
          type="text"
          name="search"
          className="form-input search-input"
          placeholder={PLACEHOLDERS[mode]}
          value={text}
          maxLength={300}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <button type="submit" className="btn" disabled={isBusy || text.trim().length === 0}>
          {isBusy ? "reading..." : "search"}
        </button>
      </form>
      {mode === "describe" && (
        <p className="hint">
          Describe the photo in your own words. The app turns it into filters you can check before searching.
        </p>
      )}
    </section>
  );
}

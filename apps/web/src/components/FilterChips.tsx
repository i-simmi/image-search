import { COLORS, ORDER_BY, ORIENTATIONS, type SearchFilters } from "@image-search/shared";

interface FilterChipsProps {
  filters: SearchFilters;
  onChange: (next: SearchFilters) => void;
}

const ORIENTATION_LABELS: Record<SearchFilters["orientation"], string> = {
  none: "Any",
  landscape: "Landscape",
  portrait: "Portrait",
  squarish: "Square",
};

const ORDER_LABELS: Record<SearchFilters["orderBy"], string> = {
  relevant: "Most relevant",
  latest: "Newest",
};

function colorLabel(color: SearchFilters["color"]): string {
  if (color === "none") return "Any";
  if (color === "black_and_white") return "Black and white";
  return color.charAt(0).toUpperCase() + color.slice(1);
}

interface ChoiceChipProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  optionLabel: (option: T) => string;
  resetTo: T;
  onChange: (value: T) => void;
}

/** A select inside a chip. The x button resets it, which is how a chip is removed. */
function ChoiceChip<T extends string>({
  id,
  label,
  value,
  options,
  optionLabel,
  resetTo,
  onChange,
}: ChoiceChipProps<T>) {
  return (
    <div className="chip">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const picked = options.find((option) => option === event.target.value);
          if (picked !== undefined) onChange(picked);
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabel(option)}
          </option>
        ))}
      </select>
      {value !== resetTo && (
        <button
          type="button"
          className="chip-remove"
          aria-label={`Remove the ${label.toLowerCase()} filter`}
          onClick={() => {
            onChange(resetTo);
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

/** The reading of a plain-language request, shown as filters the visitor can check and change before searching. */
export function FilterChips({ filters, onChange }: FilterChipsProps) {
  return (
    <fieldset className="chips">
      <legend>Filters from your description. Change any of them, then search.</legend>
      <div className="chip">
        <label htmlFor="chip-keywords">Keywords</label>
        <input
          id="chip-keywords"
          type="text"
          value={filters.query}
          maxLength={100}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value });
          }}
        />
      </div>
      <ChoiceChip
        id="chip-orientation"
        label="Orientation"
        value={filters.orientation}
        options={ORIENTATIONS}
        optionLabel={(option) => ORIENTATION_LABELS[option]}
        resetTo="none"
        onChange={(orientation) => {
          onChange({ ...filters, orientation });
        }}
      />
      <ChoiceChip
        id="chip-color"
        label="Color"
        value={filters.color}
        options={COLORS}
        optionLabel={colorLabel}
        resetTo="none"
        onChange={(color) => {
          onChange({ ...filters, color });
        }}
      />
      <ChoiceChip
        id="chip-order"
        label="Order"
        value={filters.orderBy}
        options={ORDER_BY}
        optionLabel={(option) => ORDER_LABELS[option]}
        resetTo="relevant"
        onChange={(orderBy) => {
          onChange({ ...filters, orderBy });
        }}
      />
    </fieldset>
  );
}

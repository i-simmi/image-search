import type { SearchFilters } from "@image-search/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FilterChips } from "../src/components/FilterChips.tsx";

afterEach(cleanup);

const reading: SearchFilters = {
  query: "calm yoga studio",
  orientation: "portrait",
  color: "green",
  orderBy: "relevant",
};

describe("FilterChips", () => {
  it("shows what the request was read as, in the controls a visitor can change", () => {
    render(<FilterChips filters={reading} onChange={() => undefined} />);

    expect(screen.getByLabelText<HTMLInputElement>("Keywords").value).toBe("calm yoga studio");
    expect(screen.getByLabelText<HTMLSelectElement>("Orientation").value).toBe("portrait");
    expect(screen.getByLabelText<HTMLSelectElement>("Color").value).toBe("green");
  });

  it("passes the whole filter set on when one choice changes", () => {
    const onChange = vi.fn();
    render(<FilterChips filters={reading} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Orientation"), { target: { value: "landscape" } });

    expect(onChange).toHaveBeenCalledWith({ ...reading, orientation: "landscape" });
  });

  it("removes a chip by resetting it to any, and only offers that for chips that are set", () => {
    const onChange = vi.fn();
    render(<FilterChips filters={reading} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove the color filter" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...reading, color: "none" });

    expect(screen.queryByRole("button", { name: "Remove the order filter" })).toBeNull();
  });

  it("lets the visitor correct the keywords as they type", () => {
    const onChange = vi.fn();
    render(<FilterChips filters={reading} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Keywords"), { target: { value: "calm lake" } });

    expect(onChange).toHaveBeenLastCalledWith({ ...reading, query: "calm lake" });
  });

  it("ignores an option value the chip does not offer", () => {
    const onChange = vi.fn();
    render(<FilterChips filters={reading} onChange={onChange} />);
    const select = screen.getByLabelText<HTMLSelectElement>("Orientation");

    fireEvent.change(select, { target: { value: "diagonal" } });

    expect(onChange).not.toHaveBeenCalled();
  });
});

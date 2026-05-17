import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FiveDotRating } from "@/components/five-dot-rating";

describe("FiveDotRating", () => {
  it("highlights the selected dot and all dots to its left", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<FiveDotRating id="focus" label="Focus requirement" value={2} onChange={onChange} hint="Hint" />);

    await user.click(screen.getByRole("radio", { name: "Focus requirement: 4" }));

    expect(onChange).toHaveBeenCalledWith(4);
    expect(screen.getByRole("radio", { name: "Focus requirement: 2" })).toHaveAttribute("aria-checked", "true");
  });
});

import { describe, expect, it } from "vitest";
import { TabCycle } from "./tab-cycle";
describe("tab cycling", () => {
  it("wraps visual order forward and backward", () => {
    const cycle = new TabCycle();
    cycle.update(["a", "b", "c"], "a");
    expect(cycle.step(-1, "tab-order")).toBe("c");
    cycle.update(["a", "b", "c"], "c");
    expect(cycle.step(1, "tab-order")).toBe("a");
    expect(cycle.step(1, "tab-order")).toBe("b");
  });
  it("freezes MRU for a held Control gesture and commits on release", () => {
    const cycle = new TabCycle(),
      tabs = ["a", "b", "c", "d"];
    for (const tab of ["a", "c", "b", "d"]) cycle.update(tabs, tab);
    expect(cycle.step(1, "focus-history")).toBe("b");
    cycle.update(tabs, "b");
    expect(cycle.step(1, "focus-history")).toBe("c");
    cycle.update(tabs, "c");
    expect(cycle.step(-1, "focus-history")).toBe("b");
    cycle.update(tabs, "b");
    cycle.finish();
    expect(cycle.step(1, "focus-history")).toBe("d");
    cycle.update(tabs, "d");
    cycle.finish();
    expect(cycle.step(1, "focus-history")).toBe("b");
  });
  it("handles closed tabs and manual focus changes", () => {
    const cycle = new TabCycle();
    cycle.update(["a", "b", "c"], "a");
    cycle.update(["a", "b", "c"], "c");
    expect(cycle.step(1, "focus-history")).toBe("a");
    cycle.update(["a", "c"], "a");
    expect(cycle.step(1, "focus-history")).toBe("c");
    cycle.update(["a", "c", "d"], "d");
    expect(cycle.step(1, "focus-history")).toBe("c");
    cycle.update([], null);
    expect(cycle.step(1, "focus-history")).toBeNull();
  });
});

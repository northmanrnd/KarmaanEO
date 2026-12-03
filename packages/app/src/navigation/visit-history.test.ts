import { describe, expect, it } from "vitest";
import { EMPTY_VISIT_HISTORY, findVisit, recordVisit } from "./visit-history";
const a = { serverId: "host", workspaceId: "one", tabId: "a" };
const b = { ...a, tabId: "b" };
const c = { ...a, workspaceId: "two", tabId: "c" };
describe("workspace visit history", () => {
  it("tracks tab visits and workspace changes without duplicate renders", () => {
    const first = recordVisit(EMPTY_VISIT_HISTORY, a);
    expect(recordVisit(first, a)).toBe(first);
    const history = recordVisit(recordVisit(first, b), c);
    expect(history.entries).toEqual([a, b, c]);
    expect(findVisit(history, -1, () => true)).toBe(1);
    expect(findVisit({ ...history, index: 1 }, 1, () => true)).toBe(2);
  });
  it("discards forward visits after a new destination is selected", () => {
    const history = recordVisit(recordVisit(recordVisit(EMPTY_VISIT_HISTORY, a), b), c);
    const next = recordVisit({ ...history, index: 0 }, c);
    expect(next.entries).toEqual([a, c]);
    expect(findVisit(next, 1, () => true)).toBeNull();
  });
  it("skips closed tabs and deleted workspaces and disables at the bounds", () => {
    const history = recordVisit(recordVisit(recordVisit(EMPTY_VISIT_HISTORY, a), b), c);
    expect(findVisit(history, -1, (visit) => visit.tabId !== "b")).toBe(0);
    expect(findVisit(history, -1, () => false)).toBeNull();
    expect(findVisit({ ...history, index: 0 }, -1, () => true)).toBeNull();
    expect(findVisit(EMPTY_VISIT_HISTORY, 1, () => true)).toBeNull();
  });
  it("bounds retained visits", () => {
    let history = EMPTY_VISIT_HISTORY;
    for (let n = 0; n < 250; n++) history = recordVisit(history, { ...a, tabId: String(n) });
    expect(history.entries).toHaveLength(200);
    expect(history.index).toBe(199);
  });
});

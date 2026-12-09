import { expect, it } from "vitest";
import type { SplitNode } from "@/stores/workspace-layout-actions";
import { hasRightViewer } from "./layout";
const pane = (id: string, hidden = false): SplitNode => ({
  kind: "pane",
  pane: { id, tabIds: [id], focusedTabId: id, hidden },
});
const split = (
  children: SplitNode[],
  direction: "horizontal" | "vertical" = "horizontal",
): SplitNode => ({
  kind: "group",
  group: { id: "split", direction, sizes: children.map(() => 1 / children.length), children },
});
it("collapses for right viewers and restores when closed or hidden", () => {
  expect(hasRightViewer(pane("chat"), "chat")).toBe(false);
  expect(hasRightViewer(split([pane("chat"), pane("pdf")]), "chat")).toBe(true);
  expect(hasRightViewer(split([pane("chat"), pane("pdf", true)]), "chat")).toBe(false);
  expect(hasRightViewer(split([pane("files"), pane("chat")]), "chat")).toBe(false);
  expect(hasRightViewer(split([pane("chat"), pane("terminal")], "vertical"), "chat")).toBe(false);
  expect(
    hasRightViewer(
      split([split([pane("chat"), pane("terminal")], "vertical"), pane("files")]),
      "chat",
    ),
  ).toBe(true);
});

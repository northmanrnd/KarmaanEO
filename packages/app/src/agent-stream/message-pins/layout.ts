import type { SplitNode } from "@/stores/workspace-layout-actions";

function visible(node: SplitNode): boolean {
  return node.kind === "pane" ? !node.pane.hidden : node.group.children.some(visible);
}
function contains(node: SplitNode, tabId: string): boolean {
  return node.kind === "pane"
    ? node.pane.tabIds.includes(tabId)
    : node.group.children.some((child) => contains(child, tabId));
}
/** Hidden retained panes and panes on the left must not suppress the pin rail. */
export function hasRightViewer(node: SplitNode | undefined, tabId: string): boolean {
  if (!node || node.kind === "pane") return false;
  const index = node.group.children.findIndex((child) => contains(child, tabId));
  if (index < 0) return false;
  return (
    (node.group.direction === "horizontal" && node.group.children.slice(index + 1).some(visible)) ||
    hasRightViewer(node.group.children[index], tabId)
  );
}

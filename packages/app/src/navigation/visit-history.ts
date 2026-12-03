export interface NavigationVisit {
  serverId: string;
  workspaceId: string;
  tabId: string | null;
}
export interface VisitHistory {
  entries: NavigationVisit[];
  index: number;
}
export const EMPTY_VISIT_HISTORY: VisitHistory = { entries: [], index: -1 };
export function sameVisit(a: NavigationVisit | undefined, b: NavigationVisit): boolean {
  return a?.serverId === b.serverId && a.workspaceId === b.workspaceId && a.tabId === b.tabId;
}
export function recordVisit(history: VisitHistory, visit: NavigationVisit): VisitHistory {
  if (sameVisit(history.entries[history.index], visit)) return history;
  const entries = [...history.entries.slice(0, history.index + 1), visit].slice(-200);
  return { entries, index: entries.length - 1 };
}
export function findVisit(
  history: VisitHistory,
  direction: -1 | 1,
  available: (visit: NavigationVisit) => boolean,
): number | null {
  for (
    let index = history.index + direction;
    index >= 0 && index < history.entries.length;
    index += direction
  ) {
    const visit = history.entries[index]!;
    if (!sameVisit(history.entries[history.index], visit) && available(visit)) return index;
  }
  return null;
}

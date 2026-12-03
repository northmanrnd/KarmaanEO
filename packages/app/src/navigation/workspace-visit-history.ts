import { useEffect } from "react";
import { create } from "zustand";
import {
  collectAllPanes,
  collectAllTabs,
  useWorkspaceLayoutStore,
  useWorkspaceLayoutStoreHydrated,
} from "@/stores/workspace-layout-store";
import { useSessionStore } from "@/stores/session-store";
import {
  navigateToWorkspace,
  type ActiveWorkspaceSelection,
} from "@/stores/navigation-active-workspace-store";
import { revealWorkspaceTab } from "@/workspace-tabs/navigation";
import {
  EMPTY_VISIT_HISTORY,
  findVisit,
  recordVisit,
  sameVisit,
  type NavigationVisit,
  type VisitHistory,
} from "./visit-history";
export const useWorkspaceVisitHistory = create<{
  history: VisitHistory;
  pending: NavigationVisit | null;
}>(() => ({ history: EMPTY_VISIT_HISTORY, pending: null }));
export function workspaceVisitAvailable(
  visit: NavigationVisit,
  sessions: ReturnType<typeof useSessionStore.getState>["sessions"],
  layouts: ReturnType<typeof useWorkspaceLayoutStore.getState>["layoutByWorkspace"],
) {
  const session = sessions[visit.serverId];
  if (!session || ![...session.workspaces.values()].some((entry) => entry.id === visit.workspaceId))
    return false;
  if (!visit.tabId) return true;
  const layout = layouts[`${visit.serverId}:${visit.workspaceId}`];
  return !!layout && collectAllTabs(layout.root).some((entry) => entry.tabId === visit.tabId);
}
export function travelWorkspaceHistory(direction: -1 | 1) {
  const { history, pending } = useWorkspaceVisitHistory.getState();
  if (pending) return;
  const index = findVisit(history, direction, (visit) =>
    workspaceVisitAvailable(
      visit,
      useSessionStore.getState().sessions,
      useWorkspaceLayoutStore.getState().layoutByWorkspace,
    ),
  );
  if (index === null) return;
  const visit = history.entries[index]!;
  const key = `${visit.serverId}:${visit.workspaceId}`;
  const layout = useWorkspaceLayoutStore.getState().layoutByWorkspace[key];
  const target =
    layout && collectAllTabs(layout.root).find((entry) => entry.tabId === visit.tabId)?.target;
  useWorkspaceVisitHistory.setState({ history: { ...history, index }, pending: visit });
  navigateToWorkspace({
    serverId: visit.serverId,
    workspaceId: visit.workspaceId,
    ...(target ? { target } : {}),
  });
  if (visit.tabId) revealWorkspaceTab(key, visit.tabId);
}
/** Observe committed focus, including tab clicks that leave the router URL unchanged. */
export function useRecordWorkspaceVisit(selection: ActiveWorkspaceSelection | null) {
  const hydrated = useWorkspaceLayoutStoreHydrated();
  const pending = useWorkspaceVisitHistory((state) => state.pending);
  // A failed route transition must not leave the controls permanently disabled.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      if (useWorkspaceVisitHistory.getState().pending === pending)
        useWorkspaceVisitHistory.setState({ pending: null });
    }, 5000);
    return () => clearTimeout(timer);
  }, [pending]);
  const serverId = selection?.serverId;
  const workspaceId = selection?.workspaceId;
  const key = serverId && workspaceId ? `${serverId}:${workspaceId}` : null;
  const layout = useWorkspaceLayoutStore((state) =>
    key ? state.layoutByWorkspace[key] : undefined,
  );
  const pane =
    layout && collectAllPanes(layout.root).find((entry) => entry.id === layout.focusedPaneId);
  const tabId = pane?.focusedTabId ?? null;
  useEffect(() => {
    if (!serverId || !workspaceId || !layout || !pane || !hydrated) return;
    const visit = { serverId, workspaceId, tabId };
    const state = useWorkspaceVisitHistory.getState();
    if (state.pending) {
      if (
        sameVisit(state.pending, visit) ||
        (!state.pending.tabId &&
          state.pending.serverId === serverId &&
          state.pending.workspaceId === workspaceId)
      )
        useWorkspaceVisitHistory.setState({ pending: null });
      return;
    }
    useWorkspaceVisitHistory.setState({ history: recordVisit(state.history, visit) });
  }, [serverId, workspaceId, tabId, layout, hydrated, pending, pane]);
}

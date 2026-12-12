import { useLayoutEffect, useRef } from "react";
import { useStableEvent } from "@/hooks/use-stable-event";
import { TabCycle } from "./tab-cycle";

export function useTabCycle(input: {
  scope: string | null;
  pane: { id: string } | null;
  tabIds: string[];
  activeTabId: string | null;
  mode: "tab-order" | "focus-history";
  navigate: (id: string) => void;
}) {
  const models = useRef(new Map<string, TabCycle>());
  const scope = `${input.scope}:${input.pane?.id}`;
  let model = models.current.get(scope);
  if (!model) {
    model = new TabCycle();
    models.current.set(scope, model);
  }
  const cycle = model;
  useLayoutEffect(
    () => cycle.update(input.tabIds, input.activeTabId),
    [cycle, input.tabIds, input.activeTabId],
  );
  useLayoutEffect(() => cycle.finish(), [cycle, input.mode]);
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const finish = (event: KeyboardEvent) => {
      if (event.key === "Control") cycle.finish();
    };
    const blur = () => cycle.finish();
    window.addEventListener("keyup", finish);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keyup", finish);
      window.removeEventListener("blur", blur);
    };
  }, [cycle]);
  return {
    handle: useStableEvent(
      (
        action: { id: "workspace.tab.cycle"; delta: 1 | -1 } | { id: "workspace.tab.cycle-end" },
      ) => {
        if (action.id === "workspace.tab.cycle-end") {
          cycle.finish();
          return;
        }
        const next = cycle.step(action.delta, input.mode);
        if (next) input.navigate(next);
      },
    ),
  };
}

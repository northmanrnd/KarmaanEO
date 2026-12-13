import { createAuditRunner } from "./runner";
import { useFetchQuery } from "@/data/query";
import { Text, View } from "react-native";
import { PermissionRequestCard } from "@/agent-stream/view";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { getIsElectron } from "@/constants/platform";
import { AuditResultPanel, AuditPromptPanel } from "./panel";
import { getAuditModel, resolveAuditPrompt } from "./runtime";
import {
  findAudits,
  type AuditModel,
  type AuditMode,
  type AuditRunner,
  type AuditRecord,
} from "./model";
import type { AuditEditorActions } from "./context";
import type { Rect } from "@/components/ui/anchor";
import { AuditPopover } from "./popover";

type Panel =
  | { kind: "closed" }
  | { kind: "scope"; anchor: Rect; insert: (record: AuditRecord) => void }
  | { kind: "result"; anchor: Rect; id: string };
export function useAudits(input: {
  host: string;
  cwd: string;
  workspaceId: string | undefined;
  provider: string | null;
  model: string | null;
  client: DaemonClient | null;
  focus: () => void;
  reportError: (message: string) => void;
  active: boolean;
}) {
  const model = useMemo(() => getAuditModel(input.host), [input.host]);
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  const runner = useMemo(
    () => (input.client ? createAuditRunner(input.client) : null),
    [input.client],
  );
  const [panel, setPanel] = useState<Panel>({ kind: "closed" });
  useEffect(() => {
    if (!input.active) setPanel({ kind: "closed" });
  }, [input.active, input.host]);
  const enabled =
    getIsElectron() && Boolean(input.provider && input.client?.supportsBackgroundWorkspaces());
  useEffect(() => {
    if (!state.loaded || !runner) return;
    for (const record of Object.values(model.getSnapshot().records)) {
      if (record.status === "running" || record.status === "starting")
        void model.watch(record.id, runner);
    }
  }, [model, runner, state.loaded]);
  const dismiss = useCallback(() => setPanel({ kind: "closed" }), []);
  const close = useCallback(() => {
    dismiss();
    input.focus();
  }, [dismiss, input]);
  const start = useCallback(
    (prompt: string) => {
      if (panel.kind !== "scope" || !input.provider || !runner) return;
      if (!prompt.trim()) return;
      const record: AuditRecord = {
        id: crypto.randomUUID(),
        host: input.host,
        workspaceId: input.workspaceId ?? null,
        cwd: input.cwd,
        provider: input.provider,
        model: input.model,
        scope: { question: prompt.trim(), context: "", sources: "", exclusions: "" },
        mode: "references",
        status: "starting",
        generation: 0,
        result: null,
        error: null,
        includePartial: false,
        createdAt: new Date().toISOString(),
      };
      try {
        panel.insert(record);
      } catch (error) {
        input.reportError(String(error));
        close();
        return;
      }
      void model.create(record, runner).catch((error) => input.reportError(String(error)));
      close();
    },
    [panel, input, runner, model, close],
  );
  const actions: AuditEditorActions = {
    model,
    enabled: enabled && state.loaded && !state.error,
    openScope: (insert, anchor) => {
      if (!enabled || !state.loaded || state.error) {
        input.reportError(
          state.error ?? "Connect an updated host and select a provider to run an audit.",
        );
        return;
      }
      setPanel({ kind: "scope", insert, anchor });
    },
    openResult: (id, anchor) => setPanel({ kind: "result", id, anchor }),
  };
  const record = panel.kind === "result" ? state.records[panel.id] : null;
  let content = null;
  if (panel.kind === "scope")
    content = <AuditPromptPanel cwd={input.cwd} onRun={start} onClose={close} />;
  if (record && runner)
    content = (
      <BoundResultPanel
        key={record.id}
        record={record}
        onClose={close}
        model={model}
        runner={runner}
        client={input.client}
      />
    );
  async function resolve(text: string) {
    if (!findAudits(text).length) return { text, attachments: [] };
    if (!input.client) throw new Error("Connect the audit’s host before sending.");
    return resolveAuditPrompt({ text, host: input.host, model, client: input.client });
  }
  return {
    actions,
    dismiss,
    panel:
      panel.kind !== "closed" && input.active ? (
        <AuditPopover anchor={panel.anchor} onClose={close}>
          {content}
        </AuditPopover>
      ) : null,
    resolve,
  };
}

function BoundResultPanel({
  record,
  onClose,
  model,
  runner,
  client,
}: {
  record: AuditRecord;
  onClose: () => void;
  model: AuditModel;
  runner: AuditRunner;
  client: DaemonClient | null;
}) {
  const followup = useCallback(
    (text: string) => model.followup(record.id, text, runner),
    [model, record.id, runner],
  );
  const configure = useCallback(
    (mode: AuditMode, partial: boolean) => model.configure(record.id, mode, partial),
    [model, record.id],
  );
  const refresh = useCallback(() => model.watch(record.id, runner), [model, record.id, runner]);
  const stop = useCallback(() => model.stop(record.id, runner), [model, record.id, runner]);
  const draft = useCallback(
    (text: string) => {
      void model.setFollowupDraft(record.id, text).catch(() => {});
    },
    [model, record.id],
  );
  const permissionQuery = useFetchQuery({
    dataShape: "value",
    staleTimeMs: 1000,
    queryKey: ["audit-permissions", record.host, record.id],
    enabled: record.status === "permission" && Boolean(client),
    queryFn: async () => (client ? client.fetchAgent(record.id) : null),
    refetchInterval: record.status === "permission" ? 2000 : false,
  });
  const permissions = permissionQuery.data?.agent.pendingPermissions;
  useEffect(() => {
    if (record.status === "permission" && permissions?.length === 0)
      void model.watch(record.id, runner);
  }, [record.status, record.id, permissions, model, runner]);
  const cards = permissions?.map((request) => ({ key: request.id, agentId: record.id, request }));
  return (
    <View>
      {permissionQuery.error ? (
        <Text accessibilityRole="alert">{String(permissionQuery.error)}</Text>
      ) : null}
      {cards?.map((permission) => (
        <PermissionRequestCard key={permission.key} permission={permission} client={client} />
      ))}
      <AuditResultPanel
        record={record}
        onClose={onClose}
        onFollowup={followup}
        onConfigure={configure}
        onRefresh={refresh}
        onStop={stop}
        onDraftChange={draft}
      />
    </View>
  );
}

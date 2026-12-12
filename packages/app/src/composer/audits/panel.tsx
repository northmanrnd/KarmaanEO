import { AgentStreamView } from "@/agent-stream/view";
import { MessageInput, type MessageInputRef } from "@/composer/input/input";
import { ComposerEditingSession } from "@/composer/editing-session";
import type { TextReplacement, MessagePayload } from "@/composer/types";
import type { StreamItem } from "@/types/stream";
import type { PendingPermission } from "@/types/shared";
import type { AgentScreenAgent } from "@/hooks/use-agent-screen-state-machine";
import type { TurnPresentation } from "@/timeline/turn-liveness";
import { AuditEditorContext } from "./context";
import { auditMessages } from "./model";
import X from "lucide-react-native/icons/x";
import { useCallback, useMemo, useRef, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusBadge } from "@/components/ui/status-badge";
import type { AuditMode, AuditRecord } from "./model";

const MODES: { value: AuditMode; label: string }[] = [
  { value: "references", label: "References" },
  { value: "fullContext", label: "Full context" },
];
const INITIAL_PROMPT: TextReplacement = { kind: "initial", key: "new-audit", text: "" };

export function AuditPromptPanel(props: {
  cwd: string;
  onRun: (prompt: string) => void;
  onClose: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [editingSession] = useState(() => new ComposerEditingSession());
  const { height } = useWindowDimensions();
  const frameStyle = useMemo(
    () => [styles.panel, { height: Math.min(560, height - 64) }],
    [height],
  );
  const run = useCallback(
    (payload: MessagePayload) => {
      if (payload.text.trim()) props.onRun(payload.text.trim());
    },
    [props],
  );
  return (
    <View style={frameStyle} testID="audit-prompt-panel">
      <View style={styles.header}>
        <Text style={styles.title}>Audit</Text>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={X}
          accessibilityLabel="Close audit"
          onPress={props.onClose}
        />
      </View>
      <View style={styles.transcript} />
      <AuditEditorContext.Provider value={null}>
        <MessageInput
          editingSession={editingSession}
          inputMode="audit"
          value={prompt}
          onChangeText={setPrompt}
          textReplacement={INITIAL_PROMPT}
          onSubmit={run}
          attachments={EMPTY_ATTACHMENTS}
          attachmentMenuItems={EMPTY_MENU_ITEMS}
          cwd={props.cwd}
          client={null}
          defaultSendBehavior="steer"
          sendShortcut="enter"
          placeholder="Message audit…"
          submitButtonAccessibilityLabel="Send audit prompt"
          autoFocus
          autoFocusKey="new-audit"
          preserveHeightOnSubmit
        />
      </AuditEditorContext.Provider>
    </View>
  );
}
export function AuditResultPanel(props: {
  record: AuditRecord;
  onClose: () => void;
  onFollowup: (text: string) => Promise<void>;
  onConfigure: (mode: AuditMode, includePartial: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
  onStop: () => Promise<void>;
  onDraftChange?: (text: string) => void;
}) {
  const [question, setQuestion] = useState(props.record.followupDraft ?? "");
  const [editingSession] = useState(() => new ComposerEditingSession());
  const [textReplacement] = useState<TextReplacement>(() => ({
    kind: "initial",
    key: props.record.id,
    text: props.record.followupDraft ?? "",
  }));
  const followupInput = useRef<MessageInputRef>(null);
  const { height } = useWindowDimensions();
  const frameStyle = useMemo(
    () => [styles.panel, { height: Math.min(560, height - 64) }],
    [height],
  );
  const [operation, setOperation] = useState<{ pending: boolean; error: string | null }>({
    pending: false,
    error: null,
  });
  const { record } = props;
  const run = useCallback(async (action: () => Promise<void>) => {
    setOperation({ pending: true, error: null });
    try {
      await action();
      setOperation({ pending: false, error: null });
    } catch (error) {
      setOperation({ pending: false, error: String(error) });
    }
  }, []);
  const changeMode = useCallback(
    (mode: AuditMode) => void run(() => props.onConfigure(mode, record.includePartial)),
    [props, record.includePartial, run],
  );
  const togglePartial = useCallback(
    () => void run(() => props.onConfigure(record.mode, !record.includePartial)),
    [props, record.mode, record.includePartial, run],
  );
  const refresh = useCallback(() => void run(props.onRefresh), [props.onRefresh, run]);
  const stop = useCallback(() => void run(props.onStop), [props.onStop, run]);
  const followup = useCallback(
    (payload: MessagePayload) =>
      void run(async () => {
        await props.onFollowup(payload.text);
        props.onDraftChange?.("");
        setQuestion("");
        followupInput.current?.replaceText("");
      }),
    [props, run],
  );
  const running =
    record.status === "starting" || record.status === "running" || record.status === "permission";
  const changeDraft = useCallback(
    (text: string) => {
      setQuestion(text);
      props.onDraftChange?.(text);
    },
    [props],
  );
  const items = useMemo<StreamItem[]>(
    () =>
      auditMessages(record).map((message) => ({
        kind: message.role === "user" ? "user_message" : "assistant_message",
        id: `${record.id}:${message.id}`,
        timestamp: new Date(message.at),
        text: message.role === "user" ? message.text : message.result[record.mode],
      })),
    [record],
  );
  const context = useMemo<AgentScreenAgent>(
    () => ({
      serverId: record.host,
      id: record.id,
      cwd: record.cwd,
      status: running ? "running" : "idle",
    }),
    [record.host, record.id, record.cwd, running],
  );
  const turn = useMemo<TurnPresentation>(
    () => ({ isActive: running, isCancelling: false, startedAt: null, turnId: null }),
    [running],
  );
  return (
    <View style={frameStyle} testID="audit-result-panel">
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {record.scope.question}
        </Text>
        <StatusBadge
          label={record.status === "ready" ? (record.result?.coverage ?? "ready") : record.status}
        />
        <Button
          variant="ghost"
          size="sm"
          leftIcon={X}
          accessibilityLabel="Close audit"
          onPress={props.onClose}
        />
      </View>
      <View style={styles.actions}>
        <SegmentedControl
          size="sm"
          options={MODES}
          value={record.mode}
          onValueChange={changeMode}
        />
        {record.result && record.result.coverage !== "complete" ? (
          <Button size="sm" variant="ghost" disabled={operation.pending} onPress={togglePartial}>
            {record.includePartial ? "Exclude partial result" : "Include partial result"}
          </Button>
        ) : null}
      </View>
      <View style={styles.transcript}>
        <AgentStreamView
          agentId={record.id}
          serverId={record.host}
          context={context}
          streamItems={items}
          streamHead={EMPTY_ITEMS}
          pendingPermissions={EMPTY_PERMISSIONS}
          turnPresentation={turn}
          readOnly
          pinRailObscured
        />
      </View>
      {record.error || operation.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {operation.error ?? record.error}
        </Text>
      ) : null}
      {record.status === "error" || record.status === "interrupted" ? (
        <Button size="sm" disabled={operation.pending} onPress={refresh}>
          Check status
        </Button>
      ) : null}
      {running ? (
        <View style={styles.actions}>
          <Text style={styles.text}>
            {record.status === "permission" ? "Permission needed" : "Auditing…"}
          </Text>
          <Button size="sm" variant="ghost" disabled={operation.pending} onPress={stop}>
            Stop audit
          </Button>
        </View>
      ) : null}
      <AuditEditorContext.Provider value={null}>
        <MessageInput
          ref={followupInput}
          editingSession={editingSession}
          inputMode="audit"
          value={question}
          onChangeText={changeDraft}
          textReplacement={textReplacement}
          onSubmit={followup}
          attachments={EMPTY_ATTACHMENTS}
          attachmentMenuItems={EMPTY_MENU_ITEMS}
          cwd={record.cwd}
          client={null}
          defaultSendBehavior="steer"
          sendShortcut="enter"
          placeholder="Follow up in this audit…"
          submitButtonAccessibilityLabel="Send audit follow-up"
          isSubmitDisabled={running || operation.pending}
          disabled={operation.pending}
          preserveHeightOnSubmit
        />
      </AuditEditorContext.Provider>
    </View>
  );
}
const EMPTY_ITEMS: StreamItem[] = [];
const EMPTY_PERMISSIONS = new Map<string, PendingPermission>();
const EMPTY_ATTACHMENTS: import("@/attachments/types").ComposerAttachment[] = [];
const EMPTY_MENU_ITEMS: import("@/composer/input/input").AttachmentMenuItem[] = [];

const styles = StyleSheet.create((theme) => ({
  panel: {
    gap: theme.spacing[2],
    padding: theme.spacing[3],
    minHeight: 0,
    backgroundColor: theme.colors.surface2,
  },
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing[2] },
  title: { flex: 1, minWidth: 0, color: theme.colors.foreground, fontSize: theme.fontSize.sm },
  transcript: { flex: 1, minHeight: 0 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing[2] },
  text: { color: theme.colors.foreground, fontSize: theme.fontSize.sm },
  error: { color: theme.colors.statusDanger, fontSize: theme.fontSize.sm },
}));

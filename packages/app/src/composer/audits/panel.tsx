import type { EditingTextInputHandle } from "@/components/ui/text-input";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { ScrollView, Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { Button } from "@/components/ui/button";
import { Field, FormTextInput } from "@/components/ui/form-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { MarkdownRenderer } from "@/components/markdown/renderer";
import { StatusBadge } from "@/components/ui/status-badge";
import { openAuditForm } from "./form";
import type { AuditMode, AuditRecord, AuditScope } from "./model";

const MODES: { value: AuditMode; label: string }[] = [
  { value: "references", label: "References" },
  { value: "fullContext", label: "Full context" },
];
const FIELDS: { key: keyof AuditScope; label: string }[] = [
  { key: "question", label: "What should this audit answer?" },
  { key: "context", label: "Context for this audit" },
  { key: "sources", label: "Sources and boundaries" },
  { key: "exclusions", label: "Exclude" },
];
export function AuditScopeForm(props: {
  provider: string;
  onRun: (scope: AuditScope) => void;
  onClose: () => void;
}) {
  const [model] = useState(openAuditForm);
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot);
  const run = useCallback(() => props.onRun(state.scope), [props, state.scope]);
  return (
    <View style={styles.panel} testID="audit-scope-form">
      <Text style={styles.text}>Audit · {props.provider}</Text>
      {FIELDS.map((field) => (
        <ScopeField key={field.key} field={field} model={model} />
      ))}
      <View style={styles.actions}>
        <Button size="sm" onPress={props.onClose}>
          Cancel
        </Button>
        <Button size="sm" variant="default" disabled={!state.canSubmit} onPress={run}>
          Run audit
        </Button>
      </View>
    </View>
  );
}
function ScopeField({
  field,
  model,
}: {
  field: (typeof FIELDS)[number];
  model: ReturnType<typeof openAuditForm>;
}) {
  const change = useCallback((value: string) => model.set(field.key, value), [model, field.key]);
  return (
    <Field label={field.label}>
      <FormTextInput
        size="sm"
        multiline
        accessibilityLabel={field.label}
        initialValue=""
        onChangeText={change}
      />
    </Field>
  );
}
export function AuditResultPanel(props: {
  record: AuditRecord;
  onClose: () => void;
  onFollowup: (text: string) => Promise<void>;
  onConfigure: (mode: AuditMode, includePartial: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
  onStop: () => Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const followupInput = useRef<EditingTextInputHandle>(null);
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
    () =>
      void run(async () => {
        await props.onFollowup(question);
        setQuestion("");
        followupInput.current?.replaceText("");
      }),
    [props, question, run],
  );
  const running =
    record.status === "starting" || record.status === "running" || record.status === "permission";
  return (
    <View style={styles.panel} testID="audit-result-panel">
      <View style={styles.actions}>
        <Text style={styles.text}>{record.scope.question}</Text>
        <StatusBadge
          label={record.status === "ready" ? (record.result?.coverage ?? "ready") : record.status}
        />
        <Button size="xs" onPress={props.onClose}>
          Close
        </Button>
      </View>
      <Text style={styles.text}>
        {[
          record.scope.context,
          record.scope.sources,
          record.scope.exclusions && `Exclusions: ${record.scope.exclusions}`,
        ]
          .filter(Boolean)
          .join("\n")}
      </Text>
      <SegmentedControl size="sm" options={MODES} value={record.mode} onValueChange={changeMode} />
      <ScrollView style={styles.result}>
        {record.result ? (
          <MarkdownRenderer text={record.result[record.mode]} compact />
        ) : (
          <Text style={styles.text}>
            {record.status === "permission"
              ? "This audit needs permission. Respond through the host’s existing permission request, then check status."
              : "The audit runs independently. You can keep writing."}
          </Text>
        )}
        {record.error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {record.error}
          </Text>
        ) : null}
        {operation.error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {operation.error}
          </Text>
        ) : null}
      </ScrollView>
      {record.result && record.result.coverage !== "complete" ? (
        <Button size="sm" disabled={operation.pending} onPress={togglePartial}>
          {record.includePartial ? "Exclude partial result" : "Include partial result with gaps"}
        </Button>
      ) : null}
      <Field label="Follow up within this audit">
        <FormTextInput
          ref={followupInput}
          size="sm"
          multiline
          initialValue=""
          onChangeText={setQuestion}
          accessibilityLabel="Audit follow-up"
        />
      </Field>
      <View style={styles.actions}>
        <Button size="sm" disabled={operation.pending} onPress={refresh}>
          Check status
        </Button>
        {running ? (
          <Button size="sm" disabled={operation.pending} onPress={stop}>
            Stop audit
          </Button>
        ) : (
          <Button size="sm" disabled={operation.pending || !question.trim()} onPress={followup}>
            Send follow-up
          </Button>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create((theme) => ({
  panel: {
    gap: theme.spacing[2],
    padding: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surface2,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing[2] },
  text: { color: theme.colors.foreground, fontSize: theme.fontSize.sm },
  error: { color: theme.colors.statusDanger, fontSize: theme.fontSize.sm },
  result: { maxHeight: 320 },
}));

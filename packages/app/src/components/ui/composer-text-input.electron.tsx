import { forwardRef, useEffect, useImperativeHandle, useRef, useMemo, type RefObject } from "react";
import { createRoot, type Root } from "react-dom/client";
import { StyleSheet as RNStyleSheet, View, type NativeSyntheticEvent } from "react-native";
import {
  EditorState,
  Compartment,
  StateEffect,
  Prec,
  Annotation,
  type Transaction,
} from "@codemirror/state";
import {
  EditorView,
  Decoration,
  WidgetType,
  ViewPlugin,
  keymap,
  placeholder,
  type DecorationSet,
} from "@codemirror/view";
import { history, historyKeymap, defaultKeymap } from "@codemirror/commands";
import { EditingTextInput as PlainTextInput } from "./text-input";
import type { EditingTextInputHandle, EditingTextInputProps } from "./text-input";
import { Button } from "./button";
import { StatusBadge } from "./status-badge";
import { LoadingSpinner } from "./loading-spinner";
import { useAuditEditor, type AuditEditorActions } from "@/composer/audits/context";
import type { Rect } from "./anchor";
import { auditToken, findAudits, isAuditTrigger, type AuditRecord } from "@/composer/audits/model";

const refresh = StateEffect.define<null>();
const programmatic = Annotation.define<boolean>();
function isProgrammatic(transaction: Transaction) {
  return transaction.annotation(programmatic);
}
const SPINNER = <LoadingSpinner color="currentColor" />;
class AuditWidget extends WidgetType {
  private root: Root | null = null;
  private element: HTMLElement | null = null;
  private openPanel = () => {
    const rect = this.element?.getBoundingClientRect();
    if (rect) this.open({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  };
  constructor(
    private record: AuditRecord | undefined,
    private id: string,
    private open: (anchor: Rect) => void,
  ) {
    super();
  }
  eq(other: AuditWidget) {
    return this.id === other.id && this.record === other.record;
  }
  toDOM() {
    const element = document.createElement("span");
    this.element = element;
    element.style.display = "inline-flex";
    element.style.verticalAlign = "middle";
    element.contentEditable = "false";
    const root = createRoot(element);
    this.root = root;
    const record = this.record;
    const running = record?.status === "running" || record?.status === "starting";
    const label = record
      ? `${record.scope.question.slice(0, 48)} · ${record.status === "ready" ? (record.result?.coverage ?? "ready") : record.status}`
      : "Audit unavailable";
    queueMicrotask(() => {
      if (this.root !== root) return;
      const leading = running ? SPINNER : null;
      root.render(
        <Button
          variant="ghost"
          size="xs"
          accessibilityLabel={label}
          onPress={this.openPanel}
          testID={`audit-pill-${this.id}`}
        >
          <StatusBadge size="xs" label={label} leading={leading} />
        </Button>,
      );
    });
    return element;
  }
  destroy() {
    const root = this.root;
    this.root = null;
    this.element = null;
    queueMicrotask(() => root?.unmount());
  }
  ignoreEvent() {
    return true;
  }
}
function nativeEvent<T>(
  event: Event,
  data: T,
  target: React.ComponentRef<typeof View>,
): NativeSyntheticEvent<T> {
  return {
    nativeEvent: data,
    currentTarget: target,
    target,
    bubbles: event.bubbles,
    cancelable: event.cancelable,
    defaultPrevented: event.defaultPrevented,
    eventPhase: event.eventPhase,
    isTrusted: event.isTrusted,
    timeStamp: event.timeStamp,
    type: event.type,
    preventDefault: () => event.preventDefault(),
    stopPropagation: () => event.stopPropagation(),
    isDefaultPrevented: () => event.defaultPrevented,
    isPropagationStopped: () => event.cancelBubble,
    persist: () => {},
  };
}
function makePills(actions: () => AuditEditorActions) {
  function decorations(view: EditorView): DecorationSet {
    const records = actions().model.getSnapshot().records;
    const ranges = findAudits(view.state.doc.toString()).map((token) =>
      Decoration.replace({
        widget: new AuditWidget(records[token.id], token.id, (anchor) =>
          actions().openResult(token.id, anchor),
        ),
      }).range(token.from, token.to),
    );
    return Decoration.set(ranges);
  }
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = decorations(view);
      }
      update(update: import("@codemirror/view").ViewUpdate) {
        if (
          update.docChanged ||
          update.transactions.some((transaction) =>
            transaction.effects.some((effect) => effect.is(refresh)),
          )
        )
          this.decorations = decorations(update.view);
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
      provide: (plugin) =>
        EditorView.atomicRanges.of((view) => view.plugin(plugin)?.decorations ?? Decoration.none),
    },
  );
}

function isTypedInput(transaction: Transaction) {
  return transaction.isUserEvent("input.type");
}

function openAuditAtCaret(
  view: EditorView,
  actions: AuditEditorActions,
  insertion: RefObject<{ from: number; to: number } | null>,
) {
  const selection = view.state.selection.main;
  if (!selection.empty || !isAuditTrigger(view.state.doc.sliceString(0, selection.head))) return;
  const rect = view.coordsAtPos(selection.head);
  if (!rect) return;
  insertion.current = { from: selection.head - 6, to: selection.head };
  actions.openScope(
    (record) => {
      const range = insertion.current;
      if (!range || view.state.doc.sliceString(range.from, range.to) !== "/audit")
        throw new Error("The audit insertion point changed. Type /audit again.");
      insertion.current = null;
      const token = auditToken(record.id);
      view.dispatch({
        changes: { from: range.from, to: range.to, insert: `${token} ` },
        selection: { anchor: range.from + token.length + 1 },
      });
      view.focus();
    },
    { x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top },
  );
}

const AuditTextInput = forwardRef<
  EditingTextInputHandle,
  EditingTextInputProps & { audit: AuditEditorActions }
>(function AuditTextInput(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const native = useRef<React.ComponentRef<typeof View>>(null);
  const editor = useRef<EditorView | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const editable = useRef(new Compartment());
  const hint = useRef(new Compartment());
  const insertion = useRef<{ from: number; to: number } | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const openTypedAudit = () => {
      if (editor.current) openAuditAtCaret(editor.current, latest.current.audit, insertion);
    };
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: latest.current.initialValue ?? "",
        extensions: [
          history(),
          keymap.of([...historyKeymap, ...defaultKeymap]),
          EditorView.lineWrapping,
          hint.current.of(placeholder(latest.current.placeholder ?? "")),
          editable.current.of(EditorView.editable.of(latest.current.editable !== false)),
          makePills(() => latest.current.audit),
          EditorView.theme({
            "&": { backgroundColor: "transparent" },
            ".cm-content": {
              padding: "0",
              fontFamily: "inherit",
              minHeight: "46px",
              caretColor: "currentColor",
            },
            ".cm-line": { padding: "0" },
            ".cm-scroller": { fontFamily: "inherit", overflow: "auto" },
            "&.cm-focused": { outline: "none" },
          }),
          EditorView.contentAttributes.of({
            "aria-label": latest.current.accessibilityLabel ?? "Message",
            "data-testid": "composer-input",
            "data-composer-input": "true",
            role: "textbox",
            "aria-multiline": "true",
          }),
          EditorView.updateListener.of((update) => {
            if (insertion.current && update.docChanged)
              insertion.current = {
                from: update.changes.mapPos(insertion.current.from),
                to: update.changes.mapPos(insertion.current.to),
              };
            if (
              update.docChanged &&
              !update.view.composing &&
              !update.transactions.some(isProgrammatic)
            )
              latest.current.onChangeText?.(update.state.doc.toString());
            if (
              update.docChanged &&
              !update.view.composing &&
              update.transactions.some(isTypedInput)
            ) {
              queueMicrotask(openTypedAudit);
            }
            if ((update.selectionSet || update.docChanged) && native.current) {
              const selection = update.state.selection.main;
              latest.current.onSelectionChange?.(
                nativeEvent(
                  new Event("selectionchange"),
                  { target: 0, selection: { start: selection.from, end: selection.to } },
                  native.current,
                ),
              );
            }
          }),
          Prec.highest(
            EditorView.domEventHandlers({
              focus: (event) => {
                if (native.current)
                  latest.current.onFocus?.(nativeEvent(event, { target: 0 }, native.current));
              },
              blur: (event) => {
                if (native.current)
                  latest.current.onBlur?.(nativeEvent(event, { target: 0 }, native.current));
              },
              compositionend: () => {
                queueMicrotask(() => {
                  if (editor.current !== view) return;
                  latest.current.onChangeText?.(view.state.doc.toString());
                  openAuditAtCaret(view, latest.current.audit, insertion);
                });
              },
              copy: (event, current) => {
                const selected = current.state.sliceDoc(
                  current.state.selection.main.from,
                  current.state.selection.main.to,
                );
                if (!findAudits(selected).length || !event.clipboardData) return false;
                const records = latest.current.audit.model.getSnapshot().records;
                const text = selected.replace(
                  /\[\[audit:([a-zA-Z0-9_-]+)\]\]/g,
                  (_token, id: string) => {
                    const record = records[id];
                    return record?.status === "ready" && record.result
                      ? record.result[record.mode]
                      : `[Pending audit: ${record?.scope.question ?? id}]`;
                  },
                );
                event.clipboardData.setData("text/plain", text);
                event.preventDefault();
                return true;
              },
              keydown: (event, current) => {
                const selection = current.state.selection.main;
                const before = current.state.doc.sliceString(0, selection.head);
                if (event.key === "Backspace" && selection.empty) {
                  const token = findAudits(before).find((item) => item.to === selection.head);
                  if (token) {
                    event.preventDefault();
                    current.dispatch({ selection: { anchor: token.from, head: token.to } });
                    return true;
                  }
                }
                if (
                  event.key === "Enter" &&
                  !event.isComposing &&
                  !event.shiftKey &&
                  selection.empty &&
                  isAuditTrigger(before)
                ) {
                  event.preventDefault();
                  openAuditAtCaret(current, latest.current.audit, insertion);
                  return true;
                }
                if (native.current)
                  latest.current.onKeyPress?.(
                    nativeEvent(
                      event,
                      {
                        key: event.key,
                        metaKey: event.metaKey,
                        ctrlKey: event.ctrlKey,
                        altKey: event.altKey,
                        shiftKey: event.shiftKey,
                        isComposing: event.isComposing,
                      },
                      native.current,
                    ),
                  );
                return event.defaultPrevented;
              },
            }),
          ),
        ],
      }),
    });
    editor.current = view;
    if (latest.current.autoFocus) view.focus();
    return () => {
      editor.current = null;
      view.destroy();
    };
  }, []);
  useEffect(() => {
    const view = editor.current;
    if (!view) return;
    view.dispatch({ effects: refresh.of(null) });
    return props.audit.model.subscribe(() => view.dispatch({ effects: refresh.of(null) }));
  }, [props.audit.model]);
  useEffect(() => {
    editor.current?.dispatch({
      effects: editable.current.reconfigure(EditorView.editable.of(props.editable !== false)),
    });
  }, [props.editable]);
  useEffect(() => {
    editor.current?.dispatch({
      effects: hint.current.reconfigure(placeholder(props.placeholder ?? "")),
    });
  }, [props.placeholder]);
  useImperativeHandle(
    ref,
    () => ({
      focus: () => editor.current?.focus(),
      blur: () => editor.current?.contentDOM.blur(),
      isFocused: () => editor.current?.hasFocus ?? false,
      getText: () => editor.current?.state.doc.toString() ?? "",
      replaceText: (text, selection) => {
        const view = editor.current;
        if (!view) return;
        view.dispatch({
          annotations: programmatic.of(true),
          changes: { from: 0, to: view.state.doc.length, insert: text },
          selection: selection ? { anchor: selection.start, head: selection.end } : undefined,
        });
      },
      setSelection: (selection) =>
        editor.current?.dispatch({ selection: { anchor: selection.start, head: selection.end } }),
      reset: () => {
        const view = editor.current;
        if (view)
          view.dispatch({
            annotations: programmatic.of(true),
            changes: { from: 0, to: view.state.doc.length, insert: "" },
          });
      },
      getNativeRef: () => editor.current?.contentDOM ?? null,
    }),
    [],
  );
  const style = RNStyleSheet.flatten(props.style);
  const containerStyle = useMemo(() => {
    const { cursor: _cursor, ...layout } = style ?? {};
    return layout;
  }, [style]);
  const domStyle = useMemo(
    () => ({
      color: typeof style?.color === "string" ? style.color : undefined,
      fontFamily: style?.fontFamily,
      fontSize: style?.fontSize,
      width: "100%",
    }),
    [style?.color, style?.fontFamily, style?.fontSize],
  );
  return (
    <View ref={native} style={containerStyle}>
      <div ref={host} style={domStyle} />
    </View>
  );
});
export const EditingTextInput = forwardRef<EditingTextInputHandle, EditingTextInputProps>(
  function ComposerTextInput(props, ref) {
    const audit = useAuditEditor();
    if (!audit) return <PlainTextInput {...props} ref={ref} />;
    return <AuditTextInput {...props} audit={audit} ref={ref} />;
  },
);

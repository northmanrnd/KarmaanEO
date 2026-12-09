import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { EditingTextInput as ComposerTextInput } from "@/components/ui/text-input/text-input.web";
import type { EditingTextInputHandle as ComposerTextInputHandle } from "@/components/ui/text-input";

interface MountedInput {
  root: Root;
  container: HTMLDivElement;
  textarea: HTMLTextAreaElement;
  inputRef: React.MutableRefObject<ComposerTextInputHandle | null>;
}

interface TextRecorder {
  changes: string[];
  onChangeText: (text: string) => void;
}

const mountedInputs: MountedInput[] = [];

function mountInput(
  onChangeText: (text: string) => void,
  inputRef: React.MutableRefObject<ComposerTextInputHandle | null> = React.createRef(),
): MountedInput {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <ComposerTextInput
        ref={inputRef}
        initialValue=""
        multiline={true}
        onChangeText={onChangeText}
        testID="composer-input"
      />,
    );
  });

  const textarea = container.querySelector("textarea");
  if (!textarea) {
    throw new Error("Composer text input did not render a textarea");
  }

  const mounted = { root, container, textarea, inputRef };
  mountedInputs.push(mounted);
  return mounted;
}

function dispatchComposition(
  textarea: HTMLTextAreaElement,
  type: "compositionstart" | "compositionend",
) {
  textarea.dispatchEvent(new CompositionEvent(type, { bubbles: true }));
}

function typeFromIme(textarea: HTMLTextAreaElement, text: string): void {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  if (!valueSetter) {
    throw new Error("HTML textarea value setter is unavailable");
  }
  valueSetter.call(textarea, text);
  textarea.dispatchEvent(new InputEvent("input", { bubbles: true, data: text }));
}

function ignoreTextChange(): void {}

function createTextRecorder(): TextRecorder {
  const changes: string[] = [];
  return {
    changes,
    onChangeText: (text) => changes.push(text),
  };
}

afterEach(() => {
  for (const mounted of mountedInputs.splice(0)) {
    act(() => mounted.root.unmount());
    mounted.container.remove();
  }
});

describe("ComposerTextInput web IME composition", () => {
  it("resets the composer text while preserving focus", () => {
    const mounted = mountInput(ignoreTextChange);
    act(() => {
      mounted.inputRef.current?.focus();
      typeFromIme(mounted.textarea, "line one\nline two");
    });

    act(() => mounted.inputRef.current?.reset());

    expect(mounted.textarea.value).toBe("");
    expect(mounted.inputRef.current?.getText()).toBe("");
    expect(document.activeElement).toBe(mounted.textarea);
  });

  it("keeps its editing handle and selection across a rerender during composition", () => {
    const recorder = createTextRecorder();
    const mounted = mountInput(recorder.onChangeText);
    const handle = mounted.inputRef.current;
    act(() => {
      handle?.focus();
      dispatchComposition(mounted.textarea, "compositionstart");
      typeFromIme(mounted.textarea, "你好");
      mounted.textarea.setSelectionRange(1, 2);
      mounted.root.render(
        <ComposerTextInput
          ref={mounted.inputRef}
          initialValue="stale publication"
          multiline
          onChangeText={recorder.onChangeText}
          placeholder="updated presentation"
        />,
      );
    });
    expect(mounted.inputRef.current).toBe(handle);
    expect(handle?.getNativeRef()).toBe(mounted.textarea);
    expect([mounted.textarea.selectionStart, mounted.textarea.selectionEnd]).toEqual([1, 2]);
    expect(document.activeElement).toBe(mounted.textarea);
    expect(recorder.changes).toEqual([]);
    act(() => dispatchComposition(mounted.textarea, "compositionend"));
    expect(recorder.changes).toEqual(["你好"]);
    expect(handle?.getText()).toBe("你好");
  });

  it("keeps locally typed text when its parent rerenders with a stale value", () => {
    const recorder = createTextRecorder();
    const mounted = mountInput(recorder.onChangeText);

    act(() => {
      typeFromIme(mounted.textarea, "locally typed");
      mounted.root.render(
        <ComposerTextInput
          initialValue=""
          multiline={true}
          onChangeText={recorder.onChangeText}
          placeholder="rerender with stale publication"
          testID="composer-input"
        />,
      );
    });

    expect(mounted.textarea.value).toBe("locally typed");
    expect(recorder.changes).toEqual(["locally typed"]);
  });

  it("keeps the DOM-owned candidate during composition and reports the committed text", () => {
    const recorder = createTextRecorder();
    const mounted = mountInput(recorder.onChangeText);

    act(() => {
      dispatchComposition(mounted.textarea, "compositionstart");
      mounted.textarea.value = "你好";
      mounted.root.render(
        <ComposerTextInput
          initialValue=""
          multiline={true}
          onChangeText={recorder.onChangeText}
          placeholder="rerender while composing"
          testID="composer-input"
        />,
      );
    });

    expect(mounted.textarea.value).toBe("你好");

    act(() => {
      dispatchComposition(mounted.textarea, "compositionend");
    });

    expect(recorder.changes).toEqual(["你好"]);
  });

  it("keeps the latest candidate across consecutive compositions", () => {
    const mounted = mountInput(ignoreTextChange);

    act(() => {
      dispatchComposition(mounted.textarea, "compositionstart");
      mounted.textarea.value = "你";
      dispatchComposition(mounted.textarea, "compositionend");
      dispatchComposition(mounted.textarea, "compositionstart");
      mounted.textarea.value = "你好";
      mounted.root.render(
        <ComposerTextInput
          initialValue="你"
          multiline={true}
          onChangeText={ignoreTextChange}
          placeholder="second composition"
          testID="composer-input"
        />,
      );
    });

    expect(mounted.textarea.value).toBe("你好");
  });

  it("defers Korean IME input events until composition commits", () => {
    const changes: string[] = [];
    const mounted = mountInput((text) => changes.push(text));

    act(() => {
      dispatchComposition(mounted.textarea, "compositionstart");
      typeFromIme(mounted.textarea, "ㅎ");
      typeFromIme(mounted.textarea, "하");
      typeFromIme(mounted.textarea, "한");
    });

    expect(changes).toEqual([]);

    act(() => {
      dispatchComposition(mounted.textarea, "compositionend");
    });

    expect(changes).toEqual(["한"]);
  });

  it("reads the live DOM value for send-path text extraction during composition", () => {
    const inputRef = React.createRef<ComposerTextInputHandle>();
    const mounted = mountInput(ignoreTextChange, inputRef);
    let queuedText = "";

    act(() => {
      dispatchComposition(mounted.textarea, "compositionstart");
      typeFromIme(mounted.textarea, "old한");
      queuedText = mounted.inputRef.current?.getText() ?? "";
    });

    expect(queuedText).toBe("old한");
    expect(mounted.textarea.value).toBe("old한");

    act(() => {
      mounted.inputRef.current?.replaceText("");
    });

    expect(mounted.textarea.value).toBe("");
  });
});

import { EditingTextInput as AuditTextInput } from "@/components/ui/composer-text-input.electron";
import { AuditEditorContext, type AuditEditorActions } from "@/composer/audits/context";
import { AuditModel, type AuditRecord } from "@/composer/audits/model";
import { page, userEvent } from "vitest/browser";

it("inserts an audit at the caret, keeps surrounding draft text, and restores its pill through undo", async () => {
  const model = new AuditModel({ read: async () => ({}), write: async () => {} });
  await model.load();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const ref = React.createRef<ComposerTextInputHandle>();
  let insert: ((record: AuditRecord) => void) | null = null;
  const actions = auditTestActions(model, (callback) => {
    insert = callback;
  });
  await act(async () =>
    root.render(
      <AuditEditorContext.Provider value={actions}>
        <AuditTextInput ref={ref} initialValue="Before /audit" />
      </AuditEditorContext.Provider>,
    ),
  );
  try {
    act(() => {
      ref.current?.setSelection({ start: 13, end: 13 });
      ref.current?.focus();
    });
    await userEvent.keyboard("{Enter}");
    expect(insert).not.toBeNull();
    const record: AuditRecord = {
      id: "test-audit",
      host: "host",
      workspaceId: null,
      cwd: "/repo",
      provider: "codex",
      model: null,
      scope: { question: "Deployment", context: "", sources: "repo", exclusions: "" },
      mode: "references",
      status: "starting",
      generation: 0,
      result: null,
      error: null,
      includePartial: false,
      createdAt: "2026-12-09T00:00:00Z",
    };
    await act(async () => {
      if (insert) insert(record);
    });
    await act(async () =>
      model.create(record, {
        create: async () => {},
        wait: () => new Promise(() => {}),
        followup: async () => {},
        stop: async () => {},
      }),
    );
    expect(ref.current?.getText()).toBe("Before [[audit:test-audit]] ");
    await expect
      .poll(() => container.querySelector('[data-testid="audit-pill-test-audit"]'))
      .not.toBeNull();
    await userEvent.keyboard("continue writing");
    expect(ref.current?.getText()).toContain("continue writing");
    await page.screenshot({ element: container });
    act(() => {
      ref.current?.setSelection({ start: 27, end: 27 });
    });
    await userEvent.keyboard("{Backspace}{Backspace}");
    expect(ref.current?.getText()).not.toContain("[[audit:test-audit]]");
    const undo = navigator.platform.includes("Mac") ? "{Meta>}z{/Meta}" : "{Control>}z{/Control}";
    await userEvent.keyboard(undo);
    expect(ref.current?.getText()).toContain("[[audit:test-audit]]");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

function auditTestActions(
  model: AuditModel,
  openScope: AuditEditorActions["openScope"],
): AuditEditorActions {
  return { model, enabled: true, openScope, openResult: () => {} };
}

import { AuditScopeForm, AuditResultPanel } from "@/composer/audits/panel";
import { vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/contexts/toast-context";

it("collects explicit scope and exposes result modes and same-audit follow-up", async () => {
  await page.viewport(1000, 760);
  const container = document.createElement("div");
  container.style.width = "680px";
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient();
  const onRun = vi.fn();
  const onClose = vi.fn();
  const onConfigure = vi.fn(async () => {});
  const onFollowup = vi.fn(async () => {});
  const onRefresh = vi.fn(async () => {});
  const onStop = vi.fn(async () => {});
  try {
    await act(async () =>
      root.render(<AuditScopeForm provider="codex" onRun={onRun} onClose={onClose} />),
    );
    const question = container.querySelector<HTMLTextAreaElement>(
      '[aria-label="What should this audit answer?"]',
    )!;
    const sources = container.querySelector<HTMLTextAreaElement>(
      '[aria-label="Sources and boundaries"]',
    )!;
    act(() => {
      typeFromIme(question, "How is deployment registered?");
      typeFromIme(sources, "deployment-fixture.txt only");
    });
    await page.getByRole("button", { name: "Run audit", exact: true }).click();
    expect(onRun).toHaveBeenCalledWith({
      question: "How is deployment registered?",
      context: "",
      sources: "deployment-fixture.txt only",
      exclusions: "",
    });
    const record = previewAudit(onRun.mock.calls[0]![0]);
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuditResultPanel
              record={record}
              onClose={onClose}
              onConfigure={onConfigure}
              onFollowup={onFollowup}
              onRefresh={onRefresh}
              onStop={onStop}
            />
          </ToastProvider>
        </QueryClientProvider>,
      ),
    );
    await page.screenshot({ element: container });
    await page.getByRole("button", { name: "Full context", exact: true }).click();
    expect(onConfigure).toHaveBeenCalledWith("fullContext", false);
    const followup = container.querySelector<HTMLTextAreaElement>(
      '[aria-label="Audit follow-up"]',
    )!;
    act(() => typeFromIme(followup, "What is still unknown?"));
    await page.getByRole("button", { name: "Send follow-up", exact: true }).click();
    expect(onFollowup).toHaveBeenCalledWith("What is still unknown?");
    await expect.poll(() => followup.value).toBe("");
    onFollowup.mockRejectedValueOnce(new Error("Host disconnected"));
    act(() => typeFromIme(followup, "Keep this question for retry"));
    await page.getByRole("button", { name: "Send follow-up", exact: true }).click();
    await expect.poll(() => container.textContent).toContain("Host disconnected");
    expect(followup.value).toBe("Keep this question for retry");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

function previewAudit(scope: AuditRecord["scope"]): AuditRecord {
  return {
    id: "preview",
    host: "host",
    workspaceId: null,
    cwd: "/fixture",
    provider: "codex",
    model: null,
    scope,
    mode: "references",
    status: "ready",
    generation: 0,
    result: {
      coverage: "partial",
      references:
        "Images build in CI; registration is manual on staging. Production remains unverified. [Source](deployment-fixture.txt)",
      fullContext:
        "CONTEXT: Synthetic deployment fixture. Image builds run in CI; deployment registration is manual on staging. Production and the historical command are unverified.",
    },
    error: null,
    includePartial: false,
    createdAt: "2026-12-09T00:00:00Z",
  };
}

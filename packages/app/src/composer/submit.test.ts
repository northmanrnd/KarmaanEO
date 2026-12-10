import { describe, expect, it, vi } from "vitest";
import { submitAgentInput } from "./submit";

function createDeferredPromise<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return {
    promise,
    resolve,
    reject,
  };
}

describe("submitAgentInput", () => {
  it("queues forced sends during compaction without losing text or attachments", async () => {
    const attachments = [{ id: "drawing" }];
    const queued: { message: string; attachments: typeof attachments }[] = [];
    let submitted = false;
    let draft = "after compact";
    let selected = attachments;
    const result = await submitAgentInput({
      message: draft,
      attachments,
      isAgentRunning: false,
      isCompacting: true,
      forceSend: true,
      canSubmit: true,
      queueMessage: (message) => {
        queued.push(message);
      },
      submitMessage: async () => {
        submitted = true;
      },
      clearDraft: () => {
        throw new Error("Must not discard a queued draft");
      },
      setUserInput: (value) => {
        draft = value;
      },
      setAttachments: (value) => {
        selected = value;
      },
      setSendError: () => {},
      setIsProcessing: () => {},
    });
    expect(result).toBe("queued");
    expect(submitted).toBe(false);
    expect(queued).toEqual([{ message: "after compact", attachments }]);
    expect(draft).toBe("");
    expect(selected).toEqual([]);
  });
  it("clears the composer before an in-flight submit resolves", async () => {
    const deferred = createDeferredPromise<void>();
    const queueMessage = vi.fn();
    const submitMessage = vi.fn(async () => {
      await deferred.promise;
    });
    const clearDraft = vi.fn();
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();

    const submitPromise = submitAgentInput({
      message: "  hello world  ",
      attachments: [],
      isAgentRunning: false,
      canSubmit: true,
      queueMessage,
      submitMessage,
      clearDraft,
      setUserInput,
      setAttachments,
      setSendError,
      setIsProcessing,
    });

    expect(queueMessage).not.toHaveBeenCalled();
    expect(submitMessage).toHaveBeenCalledWith({
      message: "hello world",
      attachments: [],
    });
    expect(setUserInput).toHaveBeenCalledWith("");
    expect(setAttachments).toHaveBeenCalledWith([]);
    expect(setSendError).toHaveBeenCalledWith(null);
    expect(setIsProcessing).toHaveBeenCalledWith(true);
    expect(clearDraft).not.toHaveBeenCalled();

    deferred.resolve();

    await expect(submitPromise).resolves.toBe("submitted");
    expect(clearDraft).toHaveBeenCalledWith("sent");
  });

  it("preserves the composer before an in-flight submit resolves when requested", async () => {
    const deferred = createDeferredPromise<void>();
    const attachments = [{ id: "img-1" }];
    const queueMessage = vi.fn();
    const submitMessage = vi.fn(async () => {
      await deferred.promise;
    });
    const clearDraft = vi.fn();
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();

    const submitPromise = submitAgentInput({
      message: "  keep me  ",
      attachments,
      submitBehavior: "preserve-and-lock",
      isAgentRunning: false,
      canSubmit: true,
      queueMessage,
      submitMessage,
      clearDraft,
      setUserInput,
      setAttachments,
      setSendError,
      setIsProcessing,
    });

    expect(queueMessage).not.toHaveBeenCalled();
    expect(submitMessage).toHaveBeenCalledWith({
      message: "keep me",
      attachments,
    });
    expect(setUserInput).not.toHaveBeenCalled();
    expect(setAttachments).not.toHaveBeenCalled();
    expect(setSendError).toHaveBeenCalledWith(null);
    expect(setIsProcessing).toHaveBeenCalledWith(true);
    expect(clearDraft).not.toHaveBeenCalled();

    deferred.resolve();

    await expect(submitPromise).resolves.toBe("submitted");
    expect(clearDraft).toHaveBeenCalledWith("sent");
  });

  it("queues while the agent is running and clears the composer immediately", async () => {
    const queueMessage = vi.fn();
    const submitMessage = vi.fn();
    const clearDraft = vi.fn();
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();

    await expect(
      submitAgentInput({
        message: "  queued message  ",
        attachments: [{ id: "img-1" }],
        isAgentRunning: true,
        canSubmit: true,
        queueMessage,
        submitMessage,
        clearDraft,
        setUserInput,
        setAttachments,
        setSendError,
        setIsProcessing,
      }),
    ).resolves.toBe("queued");

    expect(queueMessage).toHaveBeenCalledWith({
      message: "queued message",
      attachments: [{ id: "img-1" }],
    });
    expect(submitMessage).not.toHaveBeenCalled();
    expect(setUserInput).toHaveBeenCalledWith("");
    expect(setAttachments).toHaveBeenCalledWith([]);
    expect(setSendError).not.toHaveBeenCalled();
    expect(setIsProcessing).not.toHaveBeenCalled();
    expect(clearDraft).not.toHaveBeenCalled();
  });

  it("restores the composer when submit fails", async () => {
    const submitError = new Error("No host selected");
    const queueMessage = vi.fn();
    const submitMessage = vi.fn(async () => {
      throw submitError;
    });
    const clearDraft = vi.fn();
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();
    const onSubmitError = vi.fn();
    const attachments = [{ id: "img-1" }];

    await expect(
      submitAgentInput({
        message: "  hello world  ",
        attachments,
        isAgentRunning: false,
        canSubmit: true,
        queueMessage,
        submitMessage,
        clearDraft,
        setUserInput,
        setAttachments,
        setSendError,
        setIsProcessing,
        onSubmitError,
      }),
    ).resolves.toBe("failed");

    expect(onSubmitError).toHaveBeenCalledWith(submitError);
    expect(setUserInput).toHaveBeenNthCalledWith(1, "");
    expect(setUserInput).toHaveBeenNthCalledWith(2, "hello world");
    expect(setAttachments).toHaveBeenNthCalledWith(1, []);
    expect(setAttachments).toHaveBeenNthCalledWith(2, attachments);
    expect(setSendError).toHaveBeenNthCalledWith(1, null);
    expect(setSendError).toHaveBeenNthCalledWith(2, "No host selected");
    expect(setIsProcessing).toHaveBeenNthCalledWith(1, true);
    expect(setIsProcessing).toHaveBeenNthCalledWith(2, false);
    expect(clearDraft).not.toHaveBeenCalled();
  });

  it("restores a steered active-turn draft after an ambiguous immediate-send error", async () => {
    const error = new Error("connection lost after delivery");
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();

    await expect(
      submitAgentInput({
        message: "  steer this turn  ",
        attachments: [{ id: "img-1" }],
        forceSend: true,
        isAgentRunning: true,
        canSubmit: true,
        queueMessage: vi.fn(),
        submitMessage: async () => {
          throw error;
        },
        clearDraft: vi.fn(),
        setUserInput,
        setAttachments,
        setSendError,
        setIsProcessing,
      }),
    ).resolves.toBe("failed");

    expect(setUserInput).toHaveBeenNthCalledWith(1, "");
    expect(setUserInput).toHaveBeenNthCalledWith(2, "steer this turn");
    expect(setAttachments).toHaveBeenNthCalledWith(1, []);
    expect(setAttachments).toHaveBeenNthCalledWith(2, [{ id: "img-1" }]);
    expect(setSendError).toHaveBeenLastCalledWith("connection lost after delivery");
  });

  it("submits when empty submit is explicitly allowed", async () => {
    const queueMessage = vi.fn();
    const submitMessage = vi.fn(async () => {});
    const clearDraft = vi.fn();
    const setUserInput = vi.fn();
    const setAttachments = vi.fn();
    const setSendError = vi.fn();
    const setIsProcessing = vi.fn();

    await expect(
      submitAgentInput({
        message: "   ",
        attachments: [],
        allowEmptySubmit: true,
        isAgentRunning: false,
        canSubmit: true,
        queueMessage,
        submitMessage,
        clearDraft,
        setUserInput,
        setAttachments,
        setSendError,
        setIsProcessing,
      }),
    ).resolves.toBe("submitted");

    expect(queueMessage).not.toHaveBeenCalled();
    expect(submitMessage).toHaveBeenCalledWith({
      message: "",
      attachments: [],
    });
    expect(clearDraft).toHaveBeenCalledWith("sent");
  });
});

describe("audit prompt resolution", () => {
  it("blocks unresolved audits instead of dropping them from a prompt", async () => {
    const { planAuditExpansion } = await import("./audits/model");
    expect(() => planAuditExpansion("before [[audit:missing]] after", {}, "host")).toThrow(
      "unavailable",
    );
  });
});

import {
  AuditModel,
  auditMessages,
  buildAuditPrompt,
  isAuditTrigger,
  parseAuditResult,
  planAuditExpansion,
  type AuditRecord,
  type AuditRecords,
  type AuditRunner,
  type AuditRunResult,
} from "./audits/model";
function readyAudit(id: string, content = "Verified answer with source."): AuditRecord {
  return {
    id,
    host: "host",
    workspaceId: null,
    cwd: "/project",
    provider: "codex",
    model: null,
    scope: {
      question: "How is the service deployed?",
      context: "",
      sources: "repo",
      exclusions: "No deployment",
    },
    mode: "references",
    status: "ready",
    generation: 0,
    result: { coverage: "complete", references: content, fullContext: `CONTEXT: ${content}` },
    error: null,
    includePartial: false,
    createdAt: "2026-12-09T00:00:00Z",
  };
}
describe("audit lifecycle and expansion", () => {
  it("retains a mini-chat draft and transcript across reopening and reports failed follow-ups", async () => {
    let saved: AuditRecords = { a: readyAudit("a") };
    const storage = {
      read: async () => saved,
      write: async (records: AuditRecords) => {
        saved = structuredClone(records);
      },
    };
    const model = new AuditModel(storage);
    await model.load();
    await model.setFollowupDraft("a", "What remains unknown?");
    const restored = new AuditModel(storage);
    await restored.load();
    expect(restored.getSnapshot().records.a?.followupDraft).toBe("What remains unknown?");
    const runner: AuditRunner = {
      create: async () => {},
      stop: async () => {},
      wait: () => new Promise(() => {}),
      followup: async () => {
        throw new Error("Host disconnected");
      },
    };
    await expect(restored.followup("a", "What remains unknown?", runner)).rejects.toThrow(
      "Host disconnected",
    );
    expect(restored.getSnapshot().records.a?.followupDraft).toBe("What remains unknown?");
    runner.followup = async () => {};
    await restored.followup("a", "What remains unknown?", runner);
    const current = restored.getSnapshot().records.a!;
    expect(current.followupDraft).toBe("");
    expect(auditMessages(current).map((message) => message.role)).toEqual([
      "user",
      "assistant",
      "user",
    ]);
  });
  it("recognizes prose commands while leaving URLs and Markdown code alone", () => {
    expect(isAuditTrigger("Investigate this /audit")).toBe(true);
    for (const text of ["https://example.com/audit", "` /audit", "```ts\n/audit", "~~~\n/audit"])
      expect(isAuditTrigger(text)).toBe(false);
    expect(isAuditTrigger("```\n/audit\n```\n/audit")).toBe(true);
    expect(isAuditTrigger("`literal` then /audit")).toBe(true);
  });
  it("validates provider JSON with transport separators and keeps invalid output blocked", () => {
    const result = readyAudit("a").result;
    expect(parseAuditResult(`\n---\n\n${JSON.stringify(result)}`)).toEqual(result);
    expect(parseAuditResult(`\`\`\`json\n${JSON.stringify(result)}\n\`\`\``)).toEqual(result);
    expect(() => parseAuditResult("Done!")).toThrow("valid result");
    expect(buildAuditPrompt(readyAudit("a").scope)).toContain(
      '"question":"How is the service deployed?"',
    );
  });
  it("retains position and selected rendering and rejects a different host", () => {
    const a = readyAudit("a");
    const b = { ...readyAudit("b"), mode: "fullContext" as const };
    const plan = planAuditExpansion(
      "Before [[audit:b]] middle [[audit:a]] after",
      { a, b },
      "host",
    );
    expect(plan.map((item) => item.id)).toEqual(["b", "a"]);
    expect(plan[0]?.content).toContain("CONTEXT:");
    expect(() => planAuditExpansion("[[audit:a]]", { a }, "other")).toThrow("unavailable");
  });
  it("requires explicit inclusion of partial results and retains the qualification", () => {
    const a = readyAudit("a");
    a.result!.coverage = "partial";
    expect(() => planAuditExpansion("[[audit:a]]", { a }, "host")).toThrow("gaps");
    a.includePartial = true;
    expect(planAuditExpansion("[[audit:a]]", { a }, "host")[0]?.content).toContain(
      "Coverage: partial",
    );
  });
  it("spills UTF-8 results and combined audit content without truncation", () => {
    const a = readyAudit("a", "界".repeat(6000));
    expect(planAuditExpansion("[[audit:a]]", { a }, "host")[0]).toMatchObject({ file: true });
    const records = Object.fromEntries(
      ["a", "b", "c", "d"].map((id) => [id, readyAudit(id, "x".repeat(14000))]),
    );
    const plan = planAuditExpansion(
      "[[audit:a]][[audit:b]][[audit:c]][[audit:d]]",
      records,
      "host",
    );
    expect(plan.filter((entry) => entry.file)).toHaveLength(1);
    expect(plan.every((entry) => entry.content.includes("x".repeat(14000)))).toBe(true);
    const repeated = planAuditExpansion("[[audit:a]]".repeat(4), records, "host");
    expect(repeated.every((entry) => entry.file)).toBe(true);
  });
  it("persists launch identity before dispatch and restores results after reload", async () => {
    let saved: AuditRecords = {};
    const storage = {
      read: async () => saved,
      write: async (records: AuditRecords) => {
        saved = structuredClone(records);
      },
    };
    const model = new AuditModel(storage);
    await model.load();
    const a = { ...readyAudit("a"), status: "starting" as const, result: null };
    const finish = createDeferredPromise<AuditRunResult>();
    const runner: AuditRunner = {
      create: async (record) => {
        expect(saved[record.id]?.status).toBe("starting");
      },
      wait: () => finish.promise,
      stop: async () => {},
      followup: async () => {},
    };
    await model.create(a, runner);
    const changed = new Promise<void>((resolve) => {
      const off = model.subscribe(() => {
        if (model.getSnapshot().records.a?.status === "ready") {
          off();
          resolve();
        }
      });
    });
    finish.resolve({
      status: "idle",
      lastMessage: JSON.stringify(readyAudit("a").result),
      error: null,
    });
    await changed;
    await model.configure("a", "fullContext", false);
    const restored = new AuditModel(storage);
    await restored.load();
    expect(restored.getSnapshot().records.a?.result?.coverage).toBe("complete");
    expect(restored.getSnapshot().records.a?.mode).toBe("fullContext");
  });
  it("does not let a late completion overwrite a stopped audit", async () => {
    const a = readyAudit("a");
    a.status = "running";
    const model = new AuditModel({ read: async () => ({ a }), write: async () => {} });
    await model.load();
    const finish = createDeferredPromise<AuditRunResult>();
    const runner: AuditRunner = {
      create: async () => {},
      wait: () => finish.promise,
      stop: async () => {},
      followup: async () => {},
    };
    const watching = model.watch("a", runner);
    await model.stop("a", runner);
    finish.resolve({ status: "idle", lastMessage: JSON.stringify(a.result), error: null });
    await watching;
    expect(model.getSnapshot().records.a?.status).toBe("interrupted");
  });
});

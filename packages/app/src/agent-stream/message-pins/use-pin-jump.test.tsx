// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { usePinJump } from "./use-pin-jump";
const runtime = vi.hoisted(() => ({ fetchAgentTimeline: vi.fn() }));
vi.mock("@/runtime/host-runtime", () => ({ getHostRuntimeStore: () => runtime }));
const pin = {
  messageId: "message",
  epoch: "epoch",
  seq: 2,
  role: "assistant" as const,
  preview: "Answer",
};
function bindings() {
  return {
    serverId: "host",
    agentId: "chat",
    epoch: "epoch",
    viewportRef: {
      current: {
        scrollToBottom: vi.fn(),
        prepareForViewportChange: vi.fn(),
        holdReadingPosition: vi.fn(),
        scrollToMessage: vi.fn(),
      },
    },
    mountedMessageIds: new Set<string>(),
    revealLoadedMessage: vi.fn(() => false),
    onError: vi.fn(),
  };
}
it("jumps to mounted messages and rejects stale timeline epochs", () => {
  const input = bindings();
  input.mountedMessageIds.add(pin.messageId);
  const { result } = renderHook(() => usePinJump(input));
  act(() => result.current(pin));
  expect(input.viewportRef.current.scrollToMessage).toHaveBeenCalledWith(pin.messageId);
  act(() => result.current({ ...pin, epoch: "old" }));
  expect(input.onError).toHaveBeenCalledOnce();
  expect(input.viewportRef.current.scrollToMessage).toHaveBeenCalledTimes(1);
});
it("reveals a folded message before scrolling", () => {
  const input = bindings();
  input.revealLoadedMessage.mockReturnValue(true);
  const { result, rerender } = renderHook((props) => usePinJump(props), { initialProps: input });
  act(() => result.current(pin));
  expect(input.viewportRef.current.scrollToMessage).not.toHaveBeenCalled();
  input.revealLoadedMessage.mockReturnValue(false);
  rerender({ ...input, mountedMessageIds: new Set([pin.messageId]) });
  expect(input.viewportRef.current.scrollToMessage).toHaveBeenCalledWith(pin.messageId);
});
it("fetches unloaded history, then scrolls once the target mounts", async () => {
  const input = bindings();
  let finish!: () => void;
  runtime.fetchAgentTimeline.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { result, rerender } = renderHook((props) => usePinJump(props), { initialProps: input });
  act(() => result.current(pin));
  expect(runtime.fetchAgentTimeline).toHaveBeenCalledWith(
    "host",
    "chat",
    expect.objectContaining({ cursor: expect.objectContaining({ epoch: "epoch" }) }),
  );
  await act(async () => {
    rerender({ ...input, mountedMessageIds: new Set([pin.messageId]) });
    finish();
  });
  expect(input.viewportRef.current.scrollToMessage).toHaveBeenCalledWith(pin.messageId);
  expect(input.onError).not.toHaveBeenCalled();
  expect(input.viewportRef.current.scrollToMessage).toHaveBeenCalledTimes(1);
});
it("ignores a late history response after switching chats", async () => {
  const input = bindings();
  let finish!: () => void;
  runtime.fetchAgentTimeline.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { result, rerender } = renderHook((props) => usePinJump(props), { initialProps: input });
  act(() => result.current(pin));
  rerender({ ...input, agentId: "another" });
  await act(async () => finish());
  expect(input.viewportRef.current.scrollToMessage).not.toHaveBeenCalled();
  expect(input.onError).not.toHaveBeenCalled();
});

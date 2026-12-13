import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { I18nextProvider } from "react-i18next";
import { i18n } from "@/i18n/i18next";
import { MessagePinRail } from "./rail";
import { MessagePinButton } from "./button";
import { useMessagePinStore, conversationPinKey } from "./store";

const first = {
  kind: "user_message" as const,
  id: "question",
  text: "Keep localhost links inside the workspace browser.",
  timestamp: new Date(),
  timelineCursor: { epoch: "epoch", seq: 1, anchorSeq: 1 },
};
const second = {
  kind: "assistant_message" as const,
  id: "answer",
  text: "The browser runs in the background. Open its live tab whenever you want to inspect progress.",
  timestamp: new Date(),
  timelineCursor: { epoch: "epoch", seq: 2, anchorSeq: 2 },
};

const transcriptStyle = { flex: 1, padding: 48 };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  useMessagePinStore.setState({ byConversation: {} });
});
it("pins several messages, jumps, collapses for a right viewer, restores, and removes pins", async () => {
  await page.viewport(1100, 760);
  await useMessagePinStore.persist.rehydrate();
  useMessagePinStore.setState({ byConversation: {} });
  const onJump = vi.fn();
  container = document.createElement("div");
  container.style.cssText =
    "height:620px;width:1000px;display:flex;background:#fff;color:#222;font:14px system-ui";
  document.body.appendChild(container);
  root = createRoot(container);
  function Fixture({
    obscured = false,
    agentId = "chat",
  }: {
    obscured?: boolean;
    agentId?: string;
  }) {
    return (
      <I18nextProvider i18n={i18n}>
        <div style={transcriptStyle}>
          <h2>Workspace browser</h2>
          <p>{first.text}</p>
          <MessagePinButton item={first} serverId="host" agentId="chat" />
          <p>{second.text}</p>
          <MessagePinButton item={second} serverId="host" agentId="chat" />
        </div>
        <MessagePinRail serverId="host" agentId={agentId} obscured={obscured} onJump={onJump} />
      </I18nextProvider>
    );
  }
  await act(async () => root?.render(<Fixture />));
  await page.getByTestId("message-pin-question").click();
  await page.getByTestId("message-pin-answer").click();
  await expect.element(page.getByTestId("message-pins-rail")).toBeVisible();
  expect(
    useMessagePinStore.getState().byConversation[conversationPinKey("host", "chat")],
  ).toHaveLength(2);
  await page.getByTestId("message-pin-jump-answer").click();
  expect(onJump).toHaveBeenCalledWith(expect.objectContaining({ messageId: "answer" }));
  await page.screenshot();
  await act(async () => root?.render(<Fixture obscured />));
  await expect.element(page.getByTestId("message-pins-collapsed")).toBeVisible();
  await expect.element(page.getByTestId("message-pin-jump-answer")).not.toBeInTheDocument();
  await act(async () => root?.render(<Fixture />));
  await expect.element(page.getByTestId("message-pins-rail")).toBeVisible();
  await page.getByRole("button", { name: "Collapse pinned messages", exact: true }).click();
  await expect.element(page.getByTestId("message-pins-collapsed")).toBeVisible();
  await act(async () => root?.render(<Fixture obscured />));
  await act(async () => root?.render(<Fixture />));
  await expect.element(page.getByTestId("message-pins-collapsed")).toBeVisible();
  await page.getByRole("button", { name: "Expand pinned messages", exact: true }).click();
  await page.getByTestId("message-pin-remove-question").click();
  expect(
    useMessagePinStore.getState().byConversation[conversationPinKey("host", "chat")],
  ).toHaveLength(1);
  await act(async () => root?.render(<Fixture agentId="other-chat" />));
  await expect.element(page.getByTestId("message-pins-rail")).not.toBeInTheDocument();
});

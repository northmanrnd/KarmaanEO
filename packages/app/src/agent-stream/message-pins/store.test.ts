import { expect, it } from "vitest";
import {
  createMessagePinStore,
  conversationPinKey,
  pinFromMessage,
  type MessagePin,
} from "./store";

const pin = (id: string, seq: number): MessagePin => ({
  messageId: id,
  seq,
  epoch: "epoch",
  role: "assistant",
  preview: id,
});
it("keeps multiple ordered pins across reloads, isolates conversations and hosts, and unpins independently", async () => {
  const entries = new Map<string, string>();
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
  };
  const first = createMessagePinStore(storage);
  await first.persist.rehydrate();
  const key = conversationPinKey("local", "one");
  first.getState().toggle(key, pin("later", 20));
  first.getState().toggle(key, pin("earlier", 2));
  first.getState().toggle(conversationPinKey("remote", "one"), pin("other-host", 1));
  first.getState().toggle(conversationPinKey("local", "two"), pin("other-chat", 3));
  const restored = createMessagePinStore(storage);
  await restored.persist.rehydrate();
  expect(restored.getState().byConversation[key].map((entry) => entry.messageId)).toEqual([
    "earlier",
    "later",
  ]);
  restored.getState().toggle(key, pin("earlier", 2));
  expect(restored.getState().byConversation[key]).toEqual([pin("later", 20)]);
  restored.getState().remove(key, "later");
  expect(restored.getState().byConversation[key]).toEqual([]);
  expect(restored.getState().byConversation[conversationPinKey("remote", "one")]).toHaveLength(1);
  expect(restored.getState().byConversation[conversationPinKey("local", "two")]).toHaveLength(1);
});

it("rejects optimistic messages and bounds saved preview text", () => {
  const item = {
    kind: "user_message" as const,
    id: "one",
    timestamp: new Date(),
    text: " a\n".repeat(500),
  };
  expect(pinFromMessage(item)).toBeNull();
  expect(
    pinFromMessage({ ...item, timelineCursor: { epoch: "epoch", seq: 2, anchorSeq: 2 } }),
  ).toMatchObject({
    role: "user",
    messageId: "one",
    seq: 2,
    preview: expect.any(String),
  });
  expect(
    pinFromMessage({ ...item, timelineCursor: { epoch: "epoch", seq: 2, anchorSeq: 2 } })?.preview
      .length,
  ).toBeLessThanOrEqual(400);
});

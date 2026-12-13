import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { persist, type StateStorage } from "zustand/middleware";
import { z } from "zod";
import { createValidatedPersistStorage } from "@/storage/validated-persist-storage";
import type { StreamItem } from "@/types/stream";

const PinSchema = z.object({
  messageId: z.string(),
  epoch: z.string(),
  seq: z.number().int().nonnegative(),
  role: z.enum(["user", "assistant"]),
  preview: z.string().max(400),
});
export type MessagePin = z.infer<typeof PinSchema>;
const StoredSchema = z.object({ byConversation: z.record(z.string(), z.array(PinSchema)) });
type Stored = z.infer<typeof StoredSchema>;
interface PinStore extends Stored {
  toggle: (key: string, pin: MessagePin) => void;
  remove: (key: string, messageId: string) => void;
}
export const EMPTY_PINS: MessagePin[] = [];
export const conversationPinKey = (serverId: string, agentId: string) =>
  JSON.stringify([serverId, agentId]);

export function pinFromMessage(item: StreamItem): MessagePin | null {
  if (!item.timelineCursor || (item.kind !== "user_message" && item.kind !== "assistant_message"))
    return null;
  return {
    messageId: item.id,
    epoch: item.timelineCursor.epoch,
    seq: item.timelineCursor.anchorSeq,
    role: item.kind === "user_message" ? "user" : "assistant",
    preview: item.text.replace(/\s+/g, " ").trim().slice(0, 400),
  };
}

export function createMessagePinStore(storage: StateStorage = AsyncStorage) {
  return create<PinStore>()(
    persist(
      (set) => ({
        byConversation: {},
        toggle: (key, pin) =>
          set((state) => {
            const pins = state.byConversation[key] ?? EMPTY_PINS;
            const next = pins.some((entry) => entry.messageId === pin.messageId)
              ? pins.filter((entry) => entry.messageId !== pin.messageId)
              : [...pins, pin].sort((a, b) => a.seq - b.seq);
            return { byConversation: { ...state.byConversation, [key]: next } };
          }),
        remove: (key, messageId) =>
          set((state) => ({
            byConversation: {
              ...state.byConversation,
              [key]: (state.byConversation[key] ?? EMPTY_PINS).filter(
                (entry) => entry.messageId !== messageId,
              ),
            },
          })),
      }),
      {
        name: "message-pins-v1",
        storage: createValidatedPersistStorage<Stored>(storage, StoredSchema),
        partialize: ({ byConversation }) => ({ byConversation }),
      },
    ),
  );
}
export const useMessagePinStore = createMessagePinStore();

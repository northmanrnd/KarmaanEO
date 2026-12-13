import { useEffect, useRef, useState, type RefObject } from "react";
import { useStableEvent } from "@/hooks/use-stable-event";
import { getHostRuntimeStore } from "@/runtime/host-runtime";
import { planTimelinePromptJump } from "@/timeline/timeline-sync-plan";
import type { StreamViewportHandle } from "../strategy";
import type { MessagePin } from "./store";

export function usePinJump(input: {
  serverId: string;
  agentId: string;
  epoch: string | null;
  viewportRef: RefObject<StreamViewportHandle | null>;
  mountedMessageIds: { has: (id: string) => boolean };
  revealLoadedMessage: (id: string) => boolean;
  onError: () => void;
}) {
  const { mountedMessageIds, revealLoadedMessage, viewportRef, onError } = input;
  const [pending, setPending] = useState<{
    pin: MessagePin;
    request: number;
    settled: boolean;
  } | null>(null);
  const request = useRef(0);
  useEffect(() => {
    request.current += 1;
    setPending(null);
    return () => {
      request.current += 1;
    };
  }, [input.agentId, input.serverId, input.epoch]);
  const jump = useStableEvent((pin: MessagePin) => {
    const current = ++request.current;
    setPending(null);
    if (pin.epoch !== input.epoch) {
      input.onError();
      return;
    }
    input.viewportRef.current?.prepareForViewportChange();
    if (input.revealLoadedMessage(pin.messageId)) {
      setPending({ pin, request: current, settled: true });
    } else if (input.mountedMessageIds.has(pin.messageId)) {
      input.viewportRef.current?.scrollToMessage?.(pin.messageId);
    } else {
      setPending({ pin, request: current, settled: false });
      void getHostRuntimeStore()
        .fetchAgentTimeline(
          input.serverId,
          input.agentId,
          planTimelinePromptJump({ epoch: pin.epoch, seq: pin.seq }),
        )
        .then(() => {
          if (request.current === current) setPending({ pin, request: current, settled: true });
          return undefined;
        })
        .catch(() => {
          if (request.current === current) {
            setPending(null);
            input.onError();
          }
        });
    }
  });
  useEffect(() => {
    if (!pending || !pending.settled) return;
    if (revealLoadedMessage(pending.pin.messageId)) return;
    if (mountedMessageIds.has(pending.pin.messageId)) {
      viewportRef.current?.scrollToMessage?.(pending.pin.messageId);
      setPending(null);
    } else if (pending.settled) {
      setPending(null);
      onError();
    }
  }, [pending, mountedMessageIds, revealLoadedMessage, viewportRef, onError]);
  return jump;
}

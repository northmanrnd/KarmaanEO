import { useCallback, useSyncExternalStore } from "react";
import { View } from "react-native";
import { isWeb } from "@/constants/platform";
import Pin from "lucide-react-native/icons/pin";
import PinOff from "lucide-react-native/icons/pin-off";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native-unistyles";
import { ToolbarButton } from "@/components/ui/pane-content-toolbar";
import type { StreamItem } from "@/types/stream";
import { conversationPinKey, pinFromMessage, useMessagePinStore } from "./store";

export function MessagePinButton({
  item,
  serverId,
  agentId,
}: {
  item: StreamItem;
  serverId: string;
  agentId: string;
}) {
  const { t } = useTranslation();
  const hydrated = useSyncExternalStore(
    useMessagePinStore.persist.onFinishHydration,
    useMessagePinStore.persist.hasHydrated,
    () => false,
  );
  const key = conversationPinKey(serverId, agentId);
  const pinned = useMessagePinStore(
    (state) => state.byConversation[key]?.some((pin) => pin.messageId === item.id) ?? false,
  );
  const toggle = useCallback(() => {
    const current = pinFromMessage(item);
    if (current) useMessagePinStore.getState().toggle(key, current);
  }, [item, key]);
  if (!item.timelineCursor || !isWeb) return null;
  const Icon = pinned ? PinOff : Pin;
  return (
    <ToolbarButton
      compact
      disabled={!hydrated}
      selected={pinned}
      label={t(pinned ? "messagePins.unpin" : "messagePins.pin")}
      testID={`message-pin-${item.id}`}
      onPress={toggle}
    >
      <Icon size={14} color={styles.icon.color} />
    </ToolbarButton>
  );
}
const styles = StyleSheet.create((theme) => ({
  action: { alignSelf: "flex-end" },
  icon: { color: theme.colors.foregroundMuted },
}));

export function AssistantMessagePinAction(props: Parameters<typeof MessagePinButton>[0]) {
  if (!isWeb || props.item.kind !== "assistant_message" || !props.item.text.trim()) return null;
  return (
    <View style={styles.action}>
      <MessagePinButton {...props} />
    </View>
  );
}

export function UserMessagePinAction({
  item,
  serverId,
  agentId,
}: {
  item?: StreamItem;
  serverId?: string;
  agentId?: string;
}) {
  if (!item || !serverId || !agentId) return null;
  return <MessagePinButton item={item} serverId={serverId} agentId={agentId} />;
}

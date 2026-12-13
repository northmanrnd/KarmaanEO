import { isWeb } from "@/constants/platform";
import { useContainerWidthBelow } from "@/hooks/use-container-width";
import { useState, useCallback, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import Pin from "lucide-react-native/icons/pin";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import X from "lucide-react-native/icons/x";
import { useTranslation } from "react-i18next";
import { ToolbarButton } from "@/components/ui/pane-content-toolbar";
import { PressHighlight } from "@/components/ui/press-highlight";
import { type MessagePin, conversationPinKey, EMPTY_PINS, useMessagePinStore } from "./store";

export function MessagePinRail({
  serverId,
  agentId,
  obscured,
  onJump,
}: {
  serverId: string;
  agentId: string;
  obscured: boolean;
  onJump: (pin: MessagePin) => void;
}) {
  const { t } = useTranslation();
  const key = conversationPinKey(serverId, agentId);
  const pins = useMessagePinStore((state) => state.byConversation[key] ?? EMPTY_PINS);
  const [manuallyCollapsed, setCollapsed] = useState(false);
  const collapsed = obscured || manuallyCollapsed;
  const toggleCollapsed = useCallback(() => setCollapsed((previous) => !previous), []);
  if (!pins.length) return null;
  return (
    <View
      style={[styles.rail, collapsed && styles.collapsed]}
      testID={collapsed ? "message-pins-collapsed" : "message-pins-rail"}
    >
      <View style={styles.header}>
        <ToolbarButton
          compact
          label={t(collapsed ? "messagePins.expand" : "messagePins.collapse")}
          disabled={obscured}
          onPress={toggleCollapsed}
        >
          {collapsed ? (
            <Pin size={14} color={styles.icon.color} />
          ) : (
            <ChevronRight size={14} color={styles.icon.color} />
          )}
        </ToolbarButton>
        {!collapsed && <Text style={styles.heading}>{t("messagePins.title")}</Text>}
        <Text style={styles.count}>{pins.length}</Text>
      </View>
      {!collapsed && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.entries}>
          {pins.map((pin, index) => (
            <PinEntry
              key={pin.messageId}
              pin={pin}
              index={index}
              conversationKey={key}
              onJump={onJump}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function PinEntry({
  pin,
  index,
  conversationKey,
  onJump,
}: {
  pin: MessagePin;
  index: number;
  conversationKey: string;
  onJump: (pin: MessagePin) => void;
}) {
  const { t } = useTranslation();
  const jump = useCallback(() => onJump(pin), [onJump, pin]);
  const remove = useCallback(
    () => useMessagePinStore.getState().remove(conversationKey, pin.messageId),
    [conversationKey, pin.messageId],
  );
  return (
    <View style={styles.entry}>
      <PressHighlight
        style={styles.jump}
        onPress={jump}
        accessibilityRole="button"
        accessibilityLabel={t("messagePins.jump", { preview: pin.preview })}
        testID={`message-pin-jump-${pin.messageId}`}
      >
        <View style={styles.meta}>
          <Text style={styles.role}>
            {t(pin.role === "user" ? "messagePins.you" : "messagePins.assistant")}
          </Text>
          <Text style={styles.count}>{String(index + 1).padStart(2, "0")}</Text>
        </View>
        <Text style={styles.preview} numberOfLines={4}>
          {pin.preview || t("messagePins.attachment")}
        </Text>
      </PressHighlight>
      <View style={styles.remove}>
        <ToolbarButton
          compact
          label={t("messagePins.unpin")}
          onPress={remove}
          testID={`message-pin-remove-${pin.messageId}`}
        >
          <X size={12} color={styles.icon.color} />
        </ToolbarButton>
      </View>
    </View>
  );
}
export function MessagePinLayout({
  children,
  obscured = false,
  ...props
}: {
  children: ReactNode;
  obscured?: boolean;
  serverId: string;
  agentId: string;
  onJump: (pin: MessagePin) => void;
}) {
  const { onLayout, isBelow } = useContainerWidthBelow(900);
  return (
    <View style={styles.layout} onLayout={onLayout}>
      {children}
      {isWeb ? (
        <MessagePinRail
          key={`${props.serverId}:${props.agentId}`}
          {...props}
          obscured={obscured || isBelow}
        />
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create((theme) => ({
  layout: { flex: 1, minHeight: 0, flexDirection: "row" },
  rail: {
    width: 180,
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.border,
    paddingTop: theme.spacing[2],
    flexShrink: 0,
  },
  collapsed: { width: 34 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[1],
    paddingBottom: theme.spacing[2],
  },
  heading: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    flex: 1,
  },
  count: { color: theme.colors.foregroundMuted, fontSize: theme.fontSize.sm },
  icon: { color: theme.colors.foregroundMuted },
  scroll: { flex: 1 },
  entries: { padding: theme.spacing[2], gap: theme.spacing[2] },
  entry: {
    borderLeftWidth: 2,
    borderLeftColor: theme.colors.borderAccent,
    paddingLeft: theme.spacing[1],
    position: "relative",
  },
  jump: {
    padding: theme.spacing[2],
    paddingTop: theme.spacing[1],
    borderRadius: theme.borderRadius.sm,
  },
  meta: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingRight: theme.spacing[4],
    marginBottom: theme.spacing[1],
  },
  role: { color: theme.colors.foregroundMuted, fontSize: theme.fontSize.sm },
  preview: { color: theme.colors.foreground, fontSize: theme.fontSize.sm, lineHeight: 17 },
  remove: { position: "absolute", right: 0, top: 0 },
}));

import { useRef, type ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { AnchoredSurface, MenuOverlay } from "@/components/ui/menu/menu-overlay";
import type { Rect } from "@/components/ui/anchor";

/** Use the existing portal, positioning, Escape, and focus ownership of anchored app panels. */
export function AuditPopover({
  anchor,
  onClose,
  children,
}: {
  anchor: Rect;
  onClose: () => void;
  children: ReactNode;
}) {
  const anchorRef = useRef<View>(null);
  const { width } = useWindowDimensions();
  return (
    <MenuOverlay visible onClose={onClose}>
      <AnchoredSurface
        open
        onClose={onClose}
        anchorRect={anchor}
        anchorRef={anchorRef}
        side="top"
        align="start"
        offset={8}
        width={Math.min(680, width - 32)}
        minWidth={0}
        testID="audit-popover"
      >
        <View>{children}</View>
      </AnchoredSurface>
    </MenuOverlay>
  );
}

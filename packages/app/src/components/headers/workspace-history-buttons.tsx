import { findVisit } from "@/navigation/visit-history";
import { useMemo } from "react";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import { View } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { ToolbarButton } from "@/components/ui/pane-content-toolbar";
import { mutedIconColorMapping } from "@/components/ui/icon-button-chrome";
import {
  workspaceVisitAvailable,
  travelWorkspaceHistory,
  useWorkspaceVisitHistory,
} from "@/navigation/workspace-visit-history";
import { useSessionStore } from "@/stores/session-store";
import { useWorkspaceLayoutStore } from "@/stores/workspace-layout-store";
const Back = withUnistyles(ArrowLeft);
const Forward = withUnistyles(ArrowRight);
const goBack = () => travelWorkspaceHistory(-1);
const goForward = () => travelWorkspaceHistory(1);
export function WorkspaceHistoryButtons() {
  const { t } = useTranslation();
  const navigation = useWorkspaceVisitHistory();
  const sessions = useSessionStore((state) => state.sessions);
  const layouts = useWorkspaceLayoutStore((state) => state.layoutByWorkspace);
  const canBack = useMemo(
    () =>
      !navigation.pending &&
      findVisit(navigation.history, -1, (visit) =>
        workspaceVisitAvailable(visit, sessions, layouts),
      ) !== null,
    [navigation, sessions, layouts],
  );
  const canForward = useMemo(
    () =>
      !navigation.pending &&
      findVisit(navigation.history, 1, (visit) =>
        workspaceVisitAvailable(visit, sessions, layouts),
      ) !== null,
    [navigation, sessions, layouts],
  );
  return (
    <View style={styles.row} testID="workspace-history-buttons">
      <ToolbarButton
        label={t("workspace.browser.controls.back")}
        onPress={goBack}
        disabled={!canBack}
        testID="workspace-history-back"
      >
        <Back size={16} uniProps={mutedIconColorMapping} />
      </ToolbarButton>
      <ToolbarButton
        label={t("workspace.browser.controls.forward")}
        onPress={goForward}
        disabled={!canForward}
        testID="workspace-history-forward"
      >
        <Forward size={16} uniProps={mutedIconColorMapping} />
      </ToolbarButton>
    </View>
  );
}
const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[1],
    marginLeft: "auto",
    zIndex: 1,
  },
}));

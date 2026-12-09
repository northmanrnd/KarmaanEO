import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard, SettingsSection, SettingsSelect } from "@/components/settings";
import { useAppSettings } from "@/hooks/use-settings";

export function TabCyclingSection() {
  const { t } = useTranslation();
  const { settings, updateSettings } = useAppSettings();
  const options = useMemo(
    () => [
      { value: "tab-order" as const, label: t("tabNavigation.tabOrder") },
      { value: "focus-history" as const, label: t("tabNavigation.focusHistory") },
    ],
    [t],
  );
  const change = useCallback(
    (tabCycleOrder: "tab-order" | "focus-history") => void updateSettings({ tabCycleOrder }),
    [updateSettings],
  );
  return (
    <SettingsSection title={t("tabNavigation.title")}>
      <SettingsCard>
        <SettingsSelect
          label={t("tabNavigation.label")}
          hint={t("tabNavigation.hint")}
          value={settings.tabCycleOrder}
          options={options}
          onValueChange={change}
        />
      </SettingsCard>
    </SettingsSection>
  );
}

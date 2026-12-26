import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { tabActionTrigger } from "@/components/tab-action-trigger";
import { useT } from "@/lib/i18n";
import { tabAction, tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const platform = usePlatformTabsOptions();
  const c = useThemeColors();
  const { t } = useT();
  return (
    <NativeTabs {...platform} tintColor={c.primary} indicatorColor={c.primaryTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{t.tabs[tab.key]}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
      {tabActionTrigger(tabAction(t.addShift))}
    </NativeTabs>
  );
}

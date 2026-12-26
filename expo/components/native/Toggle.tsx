import { Switch, Text, View } from "react-native";

import { useThemeColors } from "@/lib/theme";

import type { ToggleProps } from "./types";

export function Toggle({ label, detail, value, onChange, disabled, tint }: ToggleProps) {
  const c = useThemeColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, color: c.foreground }}>{label}</Text>
        {detail ? <Text style={{ fontSize: 15, color: c.mutedForeground }}>{detail}</Text> : null}
      </View>
      {/* The web switch draws its thumb off the track inside a right-to-left row. */}
      <View style={{ direction: "ltr" }}>
        <Switch
          accessibilityLabel={label}
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: tint ?? c.primary }}
        />
      </View>
    </View>
  );
}

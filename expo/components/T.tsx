import { Text as RNText, type TextProps } from "react-native";

import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** App text that follows the chosen language: right-aligned Arabic, left-aligned English. */
export function T({ className, style, ...props }: TextProps) {
  const { rtl } = useT();
  return (
    <RNText
      className={cn("text-[17px] text-foreground", className)}
      style={[{ textAlign: rtl ? "right" : "left", writingDirection: rtl ? "rtl" : "ltr" }, style]}
      {...props}
    />
  );
}

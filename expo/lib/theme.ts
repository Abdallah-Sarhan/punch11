import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// hero* is the time card's header strip, primaryTint the selected-tab pill, action the fill under white button labels.
export const palette = {
  light: {
    background: "#f6f8f9",
    foreground: "#10242e",
    card: "#ffffff",
    cardForeground: "#10242e",
    primary: "#0d7c86",
    primaryForeground: "#ffffff",
    secondary: "#e6ecef",
    secondaryForeground: "#10242e",
    muted: "#e9eef0",
    mutedForeground: "#4f626c",
    destructive: "#c62828",
    destructiveForeground: "#ffffff",
    border: "#dfe6e9",
    input: "#e6ecef",
    hero: "#0f4c5c",
    heroForeground: "#ffffff",
    heroMuted: "#b9d6dc",
    primaryTint: "#d6ecee",
    action: "#0d7c86",
  },
  dark: {
    background: "#0b1a21",
    foreground: "#f1f6f8",
    card: "#132833",
    cardForeground: "#f1f6f8",
    primary: "#4fd1d9",
    primaryForeground: "#06262b",
    secondary: "#1c3541",
    secondaryForeground: "#f1f6f8",
    muted: "#1c3541",
    mutedForeground: "#9fb3bd",
    destructive: "#ff6b61",
    destructiveForeground: "#2a0503",
    border: "#25414e",
    input: "#1c3541",
    hero: "#123a47",
    heroForeground: "#ffffff",
    heroMuted: "#a9c9d1",
    primaryTint: "#173f47",
    action: "#0d7c86",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

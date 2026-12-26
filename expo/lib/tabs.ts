import type { TabAction } from "@/components/tab-action-shared";

/** The app's places, in order. Both tab layouts map over this list. */
export const tabs = [
  { name: "index", key: "today", sf: { default: "clock", selected: "clock.fill" }, md: "schedule", web: "schedule" },
  { name: "schedule", key: "schedule", sf: { default: "calendar", selected: "calendar" }, md: "calendar_today", web: "calendar_today" },
  { name: "alerts", key: "alerts", sf: { default: "bell", selected: "bell.fill" }, md: "notifications", web: "notifications" },
] as const;

export const tabAction = (title: string): TabAction => ({ title, sf: "plus", md: "add", web: "add", href: "/add-shift" });

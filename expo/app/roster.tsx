import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/T";
import { Button } from "@/components/ui/Button";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { longDate, useT } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { readable } from "@/lib/layout";
import { dayFromKey, type DayPlan } from "@/lib/plan";
import { parseRoster, rosterDates, suggestPlans, type RosterTable } from "@/lib/roster";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/**
 * Reading a roster: paste the rows from a spreadsheet, pick your own row, then review the week and
 * correct any shift before it lands in the planner. Everything is read on the phone.
 */
export default function RosterScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { templates, profile } = useApp();
  const [text, setText] = useState("");
  const [table, setTable] = useState<RosterTable | null>(null);
  const [row, setRow] = useState<number | null>(null);
  const [plans, setPlans] = useState<{ key: string; plan: DayPlan }[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const read = () => {
    tick();
    const parsed = parseRoster(text);
    setTable(parsed);
    // Start on the person's own row when the roster names them.
    const wanted = [profile.rosterName, profile.name]
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean);
    const mine = parsed?.names.findIndex((name) => {
      const written = name.trim().toLowerCase();
      return wanted.some((w) => written === w || written.includes(w) || w.includes(written));
    });
    setRow(mine !== undefined && mine >= 0 ? mine : null);
    setPlans(null);
    setFailed(!parsed);
  };

  const review = () => {
    if (!table || row === null) return;
    success();
    setPlans(suggestPlans(table, row, templates, new Date()));
  };

  const pick = (index: number) => {
    tick();
    setRow(index);
    setPlans(null);
  };

  const change = (key: string, templateId: string) => {
    tick();
    setPlans((current) =>
      (current ?? []).map((entry) =>
        entry.key === key
          ? // Hours the roster spelled out only belong to the shift they were read from.
            { key, plan: { templateId } }
          : entry,
      ),
    );
    setOpen(null);
  };

  const save = () => {
    if (!plans) return;
    success();
    for (const entry of plans) app.setPlan(entry.key, entry.plan);
    toast.show({ message: t.rosterSaved });
    if (router.canGoBack()) router.back();
    else router.push("/planner");
  };

  const days = table && plans ? rosterDates(table, new Date()) : [];

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}
      >
        <T className="text-[15px] text-muted-foreground">{t.rosterBody}</T>

        <View className="mt-stack">
          <Button variant="tinted" onPress={() => router.push("/scan-roster")}>
            {t.scanOrScanPhoto}
          </Button>
        </View>

        <View className="mt-group gap-item rounded-card bg-card p-inset">
          <T className="text-[13px] text-muted-foreground">{t.rosterPaste}</T>
          <Input
            multiline
            value={text}
            onChangeText={setText}
            placeholder={t.rosterPasteHint}
            accessibilityLabel={t.rosterPaste}
            style={{ minHeight: 120, textAlignVertical: "top" }}
          />
          {failed ? <T className="text-[15px]" style={{ color: c.destructive }}>{t.rosterUnread}</T> : null}
          <GlassButton label={t.rosterRead} onPress={read} fullWidth tint={c.action} prominent={!table} />
        </View>

        {table ? (
          <>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.rosterPick}</T>
            <T className="mb-stack text-[15px] text-muted-foreground">{t.rosterPickBody}</T>
            <View className="rounded-card bg-card px-inset">
              {table.names.map((name, i) => {
                const selected = row === i;
                return (
                  <Pressable
                    key={`${name}-${i}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => pick(i)}
                    className="min-h-[52px] flex-row items-center gap-item active:opacity-60"
                    style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
                  >
                    <T
                      className="flex-1 font-semibold"
                      style={{ color: selected ? c.primary : c.foreground }}
                    >
                      {name}
                    </T>
                    {selected ? <T className="text-[17px] font-semibold text-primary">✓</T> : null}
                  </Pressable>
                );
              })}
            </View>

            <View className="mt-group">
              <GlassButton
                label={t.rosterReview}
                onPress={review}
                prominent
                fullWidth
                tint={c.action}
              />
            </View>
          </>
        ) : null}

        {table && plans ? (
          <>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.rosterReview}</T>
            <T className="mb-stack text-[15px] text-muted-foreground">{t.rosterReviewBody}</T>
            <View className="rounded-card bg-card px-inset">
              {days.map((key, i) => {
                const entry = plans.find((p) => p.key === key);
                const template = entry ? templates.find((x) => x.id === entry.plan.templateId) : null;
                const label = template ? templateLabel(template, t.kind) : t.rosterNoEntry;
                const expanded = open === key;
                return (
                  <View key={key} style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      onPress={() => {
                        tick();
                        setOpen(expanded ? null : key);
                      }}
                      className="min-h-[56px] flex-row items-center gap-item active:opacity-60"
                    >
                      <View className="flex-1">
                        <T className="font-semibold">{longDate(dayFromKey(key).getTime(), lang)}</T>
                        <T className="text-[15px] text-muted-foreground">{label}</T>
                      </View>
                      <T className="text-[15px] font-semibold text-primary">{t.change}</T>
                    </Pressable>
                    {expanded ? (
                      <View className="pb-stack">
                        {templates.map((option) => (
                          <Pressable
                            key={option.id}
                            accessibilityRole="button"
                            onPress={() => change(key, option.id)}
                            className="min-h-[44px] justify-center active:opacity-60"
                          >
                            <T
                              className="text-[15px]"
                              style={{
                                color: entry?.plan.templateId === option.id ? c.primary : c.foreground,
                              }}
                            >
                              {templateLabel(option, t.kind)}
                            </T>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {plans.length === 0 ? (
              <T className="mt-group text-[15px] text-muted-foreground">{t.rosterEmptyRow}</T>
            ) : (
              <View className="mt-group">
                <GlassButton label={t.rosterSave} onPress={save} prominent fullWidth tint={c.action} />
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

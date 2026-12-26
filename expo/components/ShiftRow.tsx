import { View } from "react-native";

import { span, useT, weekday } from "@/lib/i18n";
import type { Shift } from "@/lib/reminders";

import { T } from "./T";

const tabular = { fontVariant: ["tabular-nums" as const] };

/** One shift as a line of the time card: the day, the shift, its stamped hours. */
export function ShiftRow({ shift }: { shift: Shift }) {
  const { t, lang, dir } = useT();
  return (
    <View style={{ direction: dir }} className="min-h-[64px] flex-row items-center gap-inset">
      <View className="w-[52px] items-center">
        <T className="text-[13px] text-muted-foreground" style={{ textAlign: "center" }}>
          {weekday(shift.start, lang)}
        </T>
        <T className="text-[22px] font-semibold" style={[tabular, { textAlign: "center", lineHeight: 28 }]}>
          {new Date(shift.start).getDate()}
        </T>
      </View>
      <View className="flex-1 gap-inline">
        <T className="font-semibold">{t.kind[shift.kind]}</T>
        <T className="text-[15px] text-muted-foreground" style={tabular}>
          {span(shift.start, shift.end)}
        </T>
      </View>
      {shift.sample ? <T className="text-[13px] text-muted-foreground">{t.sampleTag}</T> : null}
    </View>
  );
}

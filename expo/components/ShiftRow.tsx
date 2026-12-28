import { View } from "react-native";

import { span, useT, weekday } from "@/lib/i18n";
import { shiftLabel } from "@/lib/labels";
import { numeric } from "@/lib/layout";
import type { PlannedShift } from "@/lib/plan";
import { useApp } from "@/lib/store";

import { T } from "./T";

const tabular = { fontVariant: ["tabular-nums" as const] };

/** One shift as a line of the time card: the day, the shift, its stamped hours. */
export function ShiftRow({ shift }: { shift: PlannedShift }) {
  const { t, lang, dir } = useT();
  const { templates } = useApp();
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
        <T className="font-semibold">{shiftLabel(shift, templates, t.kind)}</T>
        <T className="text-[15px] text-muted-foreground" style={[tabular, numeric]}>
          {span(shift.start, shift.end)}
        </T>
      </View>
    </View>
  );
}

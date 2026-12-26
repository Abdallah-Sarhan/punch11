import { Link } from "expo-router";
import { Pressable, View } from "react-native";

import { T } from "@/components/T";
import { useT } from "@/lib/i18n";

export default function NotFoundScreen() {
  const { t } = useT();
  return (
    <View className="flex-1 items-center justify-center gap-inset bg-background p-margin">
      <T className="text-[22px] font-bold" style={{ textAlign: "center" }}>
        {t.notFound}
      </T>
      <Link href="/" asChild>
        <Pressable accessibilityRole="link" className="min-h-[44px] justify-center px-inset active:opacity-60">
          <T className="font-semibold text-primary">{t.goHome}</T>
        </Pressable>
      </Link>
    </View>
  );
}

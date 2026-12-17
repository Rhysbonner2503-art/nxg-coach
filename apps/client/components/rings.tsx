import { Text, View } from "react-native";
import { ringPercent } from "@/lib/telemetry";
import { colors, styles } from "@/lib/theme";

export function Ring({ value, goal, label }: { value: number | null | undefined; goal: number; label: string }) {
  const pct = ringPercent(value, goal);
  const tone = pct >= 80 ? colors.good : pct >= 50 ? colors.amber : colors.red;
  return (
    <View style={{ alignItems: "center", width: 84, gap: 6 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 5, borderColor: value == null ? colors.raised : tone, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: colors.ink, fontSize: 16, fontVariant: ["tabular-nums"] }}>{value == null ? "—" : pct}</Text>
      </View>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

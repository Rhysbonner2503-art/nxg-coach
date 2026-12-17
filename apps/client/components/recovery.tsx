import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "../lib/api";
import { colors } from "../lib/theme";

type Day = {
  connected: boolean;
  mode: string;
  day: {
    readiness?: number | null;
    sleepScore?: number | null;
    sleepHours?: number | null;
    hrvMs?: number | null;
    restingHr?: number | null;
    steps?: number | null;
    tempDeviation?: number | null;
  };
};

export function RecoveryCard({ token }: { token: string }) {
  const [data, setData] = useState<Day | null>(null);
  useEffect(() => {
    api<Day>("client/recovery", { token }).then(setData).catch(() => setData(null));
  }, [token]);
  if (!data?.connected) return null;
  const score = data.day.readiness ?? 0;
  const temp = data.day.tempDeviation;
  return (
    <View style={{ gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)", backgroundColor: colors.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 6, borderColor: colors.ice, alignItems: "center", justifyContent: "center", shadowColor: colors.ice, shadowOpacity: 0.45, shadowRadius: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 26, fontVariant: ["tabular-nums"] }}>{score}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.muted, fontSize: 12, letterSpacing: 0.6 }}>{data.mode === "mock" ? "SAMPLE OURA" : "OURA"}</Text>
          <Text style={{ color: colors.ink, fontSize: 18 }}>Readiness</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Sleep {data.day.sleepScore ?? "—"} · {data.day.sleepHours ?? "—"} h</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Metric label="HRV" value={data.day.hrvMs == null ? "—" : `${data.day.hrvMs} ms`} />
        <Metric label="Resting HR" value={data.day.restingHr == null ? "—" : `${data.day.restingHr}`} />
        <Metric label="Steps" value={data.day.steps == null ? "—" : String(data.day.steps)} />
        <Metric label="Temp" value={temp == null ? "—" : `${temp > 0 ? "+" : ""}${temp}`} />
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 120, gap: 2 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.ink, fontVariant: ["tabular-nums"] }}>{value}</Text>
    </View>
  );
}

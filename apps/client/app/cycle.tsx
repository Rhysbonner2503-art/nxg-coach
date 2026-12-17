import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Guide = { phase: string; happening: string; energy: string; training: string; hunger: string; recovery: string; scale: string };
type Bundle = {
  status: { phase: string; cycleDay: number; message: string | null; daysUntilPeriod: number } | null;
  phases: Guide[];
  lastStart: string;
  weights: { date: string; value: number }[];
  leadUpDates: string[];
};

export default function CycleScreen() {
  const { token } = useSession();
  const [data, setData] = useState<Bundle | null>(null);
  const [optIn, setOptIn] = useState(true);
  const [length, setLength] = useState("28");
  const [period, setPeriod] = useState("5");
  const [start, setStart] = useState("2026-11-23");
  const [note, setNote] = useState("");
  function load() {
    if (!token) return;
    api<Bundle>("client/cycle", { token }).then((value) => {
      setData(value);
      if (value.lastStart) setStart(value.lastStart);
      if (value.status) { setLength(String(value.status.cycleDay ? 28 : 28)); }
    }).catch((reason) => setNote(reason.message));
  }
  useEffect(load, [token]);
  const weights = data?.weights.slice(-14) ?? [];
  const peak = Math.max(...weights.map((point) => point.value), 1);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Cycle</Text>
      {data?.status?.message ? <View style={styles.card}><Text style={styles.h2}>A normal shift</Text><Text style={styles.text}>{data.status.message}</Text></View> : null}
      {data?.status ? <Text style={styles.muted}>{data.status.phase} · day {data.status.cycleDay} · period in {data.status.daysUntilPeriod} days</Text> : <Text style={styles.muted}>Tracking is off until you opt in.</Text>}
      {weights.length > 1 ? (
        <View style={{ flexDirection: "row", alignItems: "flex-end", height: 72, gap: 3 }}>
          {weights.map((point) => (
            <View key={point.date} style={{ flex: 1, height: Math.max(8, (point.value / peak) * 72), borderRadius: 3, backgroundColor: data?.leadUpDates.includes(point.date) ? "#E6A15C" : "#7ED0FF" }} />
          ))}
        </View>
      ) : null}
      <View style={styles.card}>
        <Text style={styles.h2}>{optIn ? "Tracking is on" : "Tracking is off"}</Text>
        <Text style={styles.text} onPress={() => setOptIn((value) => !value)}>{optIn ? "Tap to turn off" : "Tap to turn on"}</Text>
        <Text style={styles.label}>Cycle length</Text>
        <TextInput style={styles.input} value={length} onChangeText={setLength} keyboardType="number-pad" />
        <Text style={styles.label}>Period length</Text>
        <TextInput style={styles.input} value={period} onChangeText={setPeriod} keyboardType="number-pad" />
        <Text style={styles.label}>Last period started (YYYY-MM-DD)</Text>
        <TextInput style={styles.input} value={start} onChangeText={setStart} />
        <Button label="Save" onPress={() => {
          if (!token) return;
          api("client/cycle", { token, body: { optIn, cycleLength: Number(length), periodLength: Number(period), lastStart: start } }).then(() => { setNote("Saved"); load(); }).catch((reason) => setNote(reason.message));
        }} />
        {note ? <Text style={styles.muted}>{note}</Text> : null}
      </View>
      {data?.phases.map((phase) => (
        <View key={phase.phase} style={styles.card}>
          <Text style={styles.h2}>{phase.phase}</Text>
          <Text style={styles.text}>{phase.happening}</Text>
          <Text style={styles.muted}>Energy. {phase.energy}</Text>
          <Text style={styles.muted}>Training. {phase.training}</Text>
          <Text style={styles.muted}>Hunger. {phase.hunger}</Text>
          <Text style={styles.muted}>Recovery. {phase.recovery}</Text>
          <Text style={styles.muted}>Scale. {phase.scale}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { api } from "../lib/api";
import { colors } from "../lib/theme";

type Drink = {
  targetMl: number;
  countFluids: boolean;
  bottleMl: number | null;
  ml: number;
  caffeineMg: number;
  adherence: number;
  note: string;
  last: { label: string } | null;
};

const PRESETS = [
  { kind: "coffee", label: "1 coffee" },
  { kind: "tea", label: "1 tea" },
  { kind: "juice", label: "1 sugar-free can of juice" },
  { kind: "water", ml: 250, label: "250ml" },
  { kind: "water", ml: 500, label: "500ml" },
  { kind: "water", ml: 750, label: "750ml" },
  { kind: "water", ml: 1000, label: "1L" },
  { kind: "water", ml: 1500, label: "1.5L" },
  { kind: "water", ml: 2000, label: "2L" },
];

export function HydrationPanel({ token }: { token: string }) {
  const [data, setData] = useState<Drink | null>(null);
  const [custom, setCustom] = useState("");
  const [bottle, setBottle] = useState("");
  const [electrolytes, setElectrolytes] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Drink>("client/hydration", { token }).then(setData).catch((reason) => setError(reason.message));
  }, [token]);

  async function act(path: string, body?: unknown) {
    setError("");
    try {
      setData(await api<Drink>(path, { token, body }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save that drink.");
    }
  }

  if (!data) return null;
  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)", backgroundColor: colors.card }}>
      <Text style={{ color: colors.muted, fontSize: 12, letterSpacing: 0.6 }}>WATER</Text>
      <Text style={{ color: colors.ink, fontSize: 22, fontVariant: ["tabular-nums"] }}>{(data.ml / 1000).toFixed(2)}L of {(data.targetMl / 1000).toFixed(1)}L</Text>
      <View style={{ height: 6, borderRadius: 99, backgroundColor: colors.raised, overflow: "hidden" }}>
        <View style={{ width: `${Math.min(100, Math.round(data.adherence * 100))}%`, height: 6, backgroundColor: colors.ice }} />
      </View>
      <Text style={{ color: colors.muted, fontSize: 13 }}>Caffeine {data.caffeineMg} mg. {data.note}</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{data.countFluids ? "Tea, coffee and sugar-free juice count toward the target." : "Water only this week."}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {data.bottleMl ? (
          <Pressable onPress={() => act("client/drinks", { kind: "water", ml: data.bottleMl, electrolytes })} style={chip(true)}>
            <Text style={chipText}>My bottle · {data.bottleMl}ml</Text>
          </Pressable>
        ) : null}
        {PRESETS.map((preset) => (
          <Pressable key={preset.label} onPress={() => act("client/drinks", { kind: preset.kind, ml: preset.ml, electrolytes: preset.kind === "water" && electrolytes })} style={chip(false)}>
            <Text style={chipText}>{preset.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <TextInput value={custom} onChangeText={setCustom} keyboardType="number-pad" placeholder="Custom ml" placeholderTextColor={colors.muted} style={input} />
        <Pressable onPress={() => act("client/drinks", { kind: "water", ml: Number(custom), electrolytes })} style={chip(false)}><Text style={chipText}>Add</Text></Pressable>
        <Pressable onPress={() => setElectrolytes((value) => !value)} style={chip(electrolytes)}><Text style={chipText}>Electrolytes / Intra-workout</Text></Pressable>
        <Pressable onPress={() => act("client/drinks/undo", {})} style={chip(false)}><Text style={chipText}>Undo{data.last ? ` ${data.last.label}` : ""}</Text></Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <TextInput value={bottle} onChangeText={setBottle} keyboardType="number-pad" placeholder="My bottle ml" placeholderTextColor={colors.muted} style={input} />
        <Pressable onPress={() => act("client/bottle", { ml: Number(bottle) })} style={chip(false)}><Text style={chipText}>Save bottle</Text></Pressable>
      </View>
      {error ? <Text style={{ color: colors.red }}>{error}</Text> : null}
    </View>
  );
}

function chip(on: boolean) {
  return { borderWidth: 1, borderColor: on ? colors.ice : "rgba(255,255,255,0.08)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.raised } as const;
}
const chipText = { color: colors.ink, fontSize: 13 } as const;
const input = { minWidth: 120, flexGrow: 1, color: colors.ink, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 } as const;

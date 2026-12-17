import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../lib/api";
import { colors } from "../lib/theme";
import { useSession } from "../lib/session";

type Article = { id: string; guide: string; title: string; body: string };

const GUIDES = ["Gut Health, Sleep & Biofeedback", "What Foods Do", "Approved Food Sources"];

export default function KnowledgeScreen() {
  const { token } = useSession();
  const [query, setQuery] = useState("");
  const [guide, setGuide] = useState("");
  const [rows, setRows] = useState<Article[]>([]);

  useEffect(() => {
    if (!token) return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (guide) params.set("guide", guide);
    api<Article[]>(`client/knowledge?${params.toString()}`, { token }).then(setRows).catch(() => setRows([]));
  }, [token, query, guide]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <TextInput value={query} onChangeText={setQuery} placeholder="Search sleep, rice, protein…" placeholderTextColor={colors.muted} style={{ color: colors.ink, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 12 }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {["", ...GUIDES].map((item) => (
          <Text key={item || "all"} onPress={() => setGuide(item)} style={{ color: guide === item ? colors.bg : colors.ink, backgroundColor: guide === item ? colors.ice : colors.card, overflow: "hidden", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}>
            {item || "All"}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.id} style={{ gap: 6, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)", backgroundColor: colors.card }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{row.guide}</Text>
          <Text style={{ color: colors.ink, fontSize: 18 }}>{row.title}</Text>
          <Text style={{ color: colors.ink, lineHeight: 22 }}>{row.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

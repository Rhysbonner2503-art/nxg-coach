import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Faq = { id: string; category: string; question: string; answer: string };

export default function FaqScreen() {
  const { token } = useSession();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Faq[]>([]);
  useEffect(() => {
    if (!token) return;
    const handle = setTimeout(() => {
      api<Faq[]>(`client/faqs?q=${encodeURIComponent(query)}`, { token }).then(setRows).catch(() => setRows([]));
    }, 150);
    return () => clearTimeout(handle);
  }, [token, query]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>FAQs</Text>
      <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor="#8E98A8" />
      {rows.map((row) => (
        <View key={row.id} style={styles.card}>
          <Text style={styles.muted}>{row.category}</Text>
          <Text style={styles.h2}>{row.question}</Text>
          <Text style={styles.text}>{row.answer}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

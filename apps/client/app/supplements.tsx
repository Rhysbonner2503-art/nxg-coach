import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Plan = { name: string; notes: string | null; items: { id: string; name: string; amount: string; timing: string | null }[] } | null;

export default function SupplementsScreen() {
  const { token } = useSession();
  const [plan, setPlan] = useState<Plan>(undefined as unknown as Plan);
  useEffect(() => {
    if (!token) return;
    api<Plan>("client/supplements", { token }).then(setPlan);
  }, [token]);
  if (plan === (undefined as unknown as Plan)) return null;
  if (!plan) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.muted}>No supplement plan yet.</Text></ScrollView>;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>{plan.name}</Text>
      <Text style={styles.muted}>{plan.notes || "Written by your coach."}</Text>
      {plan.items.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.h2}>{item.name}</Text>
          <Text style={styles.text}>{item.amount}</Text>
          <Text style={styles.muted}>{item.timing}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

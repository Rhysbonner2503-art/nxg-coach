import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Meals = { wake: string; sleep: string; count: number; meals: { label: string; time: string }[] };

export default function ProfileScreen() {
  const { me, token } = useSession();
  const [desk, setDesk] = useState(false);
  const [meals, setMeals] = useState<Meals | null>(null);
  const [wake, setWake] = useState("08:00");
  const [sleep, setSleep] = useState("23:00");
  const [count, setCount] = useState("4");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    const path = (globalThis as { location?: { pathname?: string } }).location?.pathname ?? "";
    setDesk(path.startsWith("/phone"));
  }, []);
  useEffect(() => {
    if (!token) return;
    api<Meals | null>("client/meals", { token }).then((value) => {
      setMeals(value);
      if (value) { setWake(value.wake); setSleep(value.sleep); setCount(String(value.count)); }
    }).catch(() => setMeals(null));
  }, [token]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>{me?.name ?? "You"}</Text>
      <Text style={styles.muted}>{me?.viewOnly ? "Coach preview" : "Athlete"}</Text>
      {desk ? <Text style={styles.text} onPress={() => { (globalThis as { location?: { href: string } }).location!.href = "/clients"; }}>Open coach desk</Text> : null}
      <Link href="/chat" style={styles.text}>Messages</Link>
      <Link href="/faq" style={styles.text}>FAQs</Link>
      <Link href="/knowledge" style={styles.text}>Knowledge bank</Link>
      <Link href="/cycle" style={styles.text}>Cycle and the four phases</Link>
      <Link href="/notifications" style={styles.text}>Notifications</Link>
      <Link href="/daily" style={styles.text}>Today's numbers</Link>
      <Link href="/supplements" style={styles.text}>Supplements</Link>
      <Text style={styles.text} onPress={() => token && api("client/oura", { token, body: { connected: true } }).then(() => setSaved("Sample Oura day is on."))}>Use the sample Oura day</Text>
      <Text style={styles.text} onPress={() => token && api("client/oura", { token, body: { connected: false } }).then(() => setSaved("Oura disconnected."))}>Disconnect Oura</Text>
      <Text style={styles.text} onPress={() => token && api("client/guide", { token, body: { dismissed: false } })}>Show the welcome guide</Text>
      <View style={styles.card}>
        <Text style={styles.h2}>Meal times</Text>
        <Text style={styles.muted}>{meals?.meals?.map((meal) => `${meal.label} ${meal.time}`).join(" · ") || "No times yet."}</Text>
        <Text style={styles.label}>Wake</Text>
        <TextInput style={styles.input} value={wake} onChangeText={setWake} />
        <Text style={styles.label}>Sleep</Text>
        <TextInput style={styles.input} value={sleep} onChangeText={setSleep} />
        <Text style={styles.label}>Meals (3 to 6)</Text>
        <TextInput style={styles.input} value={count} onChangeText={setCount} keyboardType="number-pad" />
        <Button label="Save meal times" onPress={() => {
          if (!token) return;
          api<Meals>("client/meals", { token, body: { wake, sleep, count: Number(count) } }).then((value) => { setMeals(value); setSaved("Saved"); }).catch((reason) => setSaved(reason.message));
        }} />
        {saved ? <Text style={styles.muted}>{saved}</Text> : null}
      </View>
      <Link href="/settings" style={styles.text}>Export, privacy and delete</Link>
    </ScrollView>
  );
}

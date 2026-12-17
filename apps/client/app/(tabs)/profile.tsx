import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text } from "react-native";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

export default function ProfileScreen() {
  const { me } = useSession();
  const [desk, setDesk] = useState(false);
  useEffect(() => {
    const path = (globalThis as { location?: { pathname?: string } }).location?.pathname ?? "";
    setDesk(path.startsWith("/phone"));
  }, []);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>{me?.name ?? "You"}</Text>
      <Text style={styles.muted}>{me?.viewOnly ? "Coach preview" : "Athlete"}</Text>
      {desk ? <Text style={styles.text} onPress={() => { (globalThis as { location?: { href: string } }).location!.href = "/clients"; }}>Open coach desk</Text> : null}
      <Link href="/chat" style={styles.text}>Messages</Link>
      <Link href="/notifications" style={styles.text}>Notifications</Link>
      <Link href="/daily" style={styles.text}>Today's numbers</Link>
      <Link href="/supplements" style={styles.text}>Supplements</Link>
      <Link href="/settings" style={styles.text}>Export, privacy and delete</Link>
    </ScrollView>
  );
}

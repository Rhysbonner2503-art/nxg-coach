import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatUk } from "@/lib/dates";
import { styles } from "@/lib/theme";

type Note = { id: string; title: string; body: string; created_at: string; read_at: string | null };

export default function NotificationsScreen() {
  const { token, me } = useSession();
  const [notes, setNotes] = useState<Note[]>([]);
  useEffect(() => {
    if (!token) return;
    const load = () => api<Note[]>("client/notifications", { token }).then(setNotes);
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [token]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Notifications</Text>
      <Text style={styles.muted}>Alerts stay in this list and refresh on their own. A lock-screen push needs an iPhone or Android build and Apple Push Notification service, or a similar provider. That is not connected.</Text>
      {notes.length === 0 ? <Text style={styles.muted}>Nothing waiting.</Text> : null}
      {notes.map((note) => (
        <Pressable key={note.id} style={styles.card} onPress={() => {
          if (!token || me?.viewOnly || note.read_at) return;
          api("client/notifications/read", { token, body: { id: note.id } }).then(() => {
            setNotes((current) => current.map((item) => item.id === note.id ? { ...item, read_at: "read" } : item));
          });
        }}>
          <Text style={styles.h2}>{note.title}</Text>
          <Text style={styles.text}>{note.body}</Text>
          <Text style={styles.muted}>{note.read_at ? "Read" : "Unread"} · {formatUk(note.created_at)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

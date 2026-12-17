import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatStamp } from "@/lib/dates";
import { colors, styles } from "@/lib/theme";

type Message = { id: string; sender_role: string; body: string; sent_at: string };

export default function ChatScreen() {
  const { token, me } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  function load() {
    if (!token) return;
    api<Message[]>("client/messages", { token }).then(setMessages).catch((reason) => setError(reason.message));
  }
  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [token]);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Coach</Text>
      {messages.map((message) => (
        <View key={message.id} style={[styles.card, { alignSelf: message.sender_role === "client" ? "flex-end" : "flex-start", maxWidth: "88%" }]}>
          <Text style={styles.text}>{message.body}</Text>
          <Text style={styles.muted}>{message.sender_role} · {formatStamp(message.sent_at)}</Text>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {me?.viewOnly ? <Text style={styles.muted}>View only. Messages stay as they are.</Text> : (
        <View style={{ gap: 8 }}>
          <TextInput value={body} onChangeText={setBody} placeholder="Write to your coach" placeholderTextColor={colors.muted} style={styles.input} />
          <Button label="Send" onPress={() => {
            if (!token) return;
            api("client/messages", { token, body: { body } })
              .then(() => { setBody(""); load(); })
              .catch((reason) => setError(reason.message));
          }} />
        </View>
      )}
    </ScrollView>
  );
}

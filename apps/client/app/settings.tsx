import { router } from "expo-router";
import { useState } from "react";
import { Platform, ScrollView, Text } from "react-native";
import { Button, Field, Ghost } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

export default function SettingsScreen() {
  const { token, me, signOut } = useSession();
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>{me?.name}</Text>
      <Text style={styles.muted}>{me?.viewOnly ? "You are previewing this account." : "Your data stays yours."}</Text>
      <Text style={styles.muted}>Apple Health and Health Connect need a device build and permission. Daily numbers can take a labelled sample until then. Register this browser if you want local push logs; a real Expo token arrives with the device build.</Text>
      <Button label="Register this device" onPress={() => {
        if (!token || !me) return;
        api("client/device", { token, body: { token: `dev-${me.id}`, platform: Platform.OS } }).then(() => setNote("This device is registered for reminders.")).catch((reason) => setError(reason.message));
      }} />
      <Ghost label="Privacy notice" onPress={() => router.push("/privacy")} />
      <Button label="Download my data" onPress={() => {
        if (!token) return;
        api<Record<string, unknown>>("client/export", { token }).then((data) => {
          if (Platform.OS === "web") {
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "coach-app-my-data.json";
            link.click();
            URL.revokeObjectURL(url);
          }
          setNote(data.protocol ? "Export included a protocol, which it should not." : "Download started. It does not include a private protocol.");
        }).catch((reason) => setError(reason.message));
      }} />
      <Text style={styles.muted}>To delete the account, type DELETE. This removes the profile, logs, photos and messages.</Text>
      <Field label="Type DELETE" value={phrase} onChange={setPhrase} />
      {me?.viewOnly ? <Text style={styles.muted}>View only. Delete is switched off.</Text> : (
        <Button label="Delete my account" disabled={phrase !== "DELETE"} onPress={() => {
          if (!token) return;
          api("client/account", { method: "DELETE", token }).then(() => signOut()).then(() => router.replace("/login")).catch((reason) => setError(reason.message));
        }} />
      )}
      <Ghost label="Sign out" onPress={() => signOut().then(() => router.replace("/login"))} />
      {note ? <Text style={styles.muted}>{note}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

import { Link, Redirect, router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button, Field } from "@/components/ui";
import { useSession } from "@/lib/session";
import { colors, styles } from "@/lib/theme";

const CONSENT = "I explicitly consent to Coach App storing my health data — weight, measurements, progress photos, nutrition, training and wellbeing answers — so my coach can coach me. This is special category data under UK GDPR. I can export it or delete my account at any time.";

export default function SignupScreen() {
  const { token, signUp } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  if (token) return <Redirect href="/" />;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Create an account</Text>
      <Text style={styles.muted}>Health data is only stored after you agree. The notice is a draft until a real policy URL is added.</Text>
      <Field label="Name" value={name} onChange={setName} />
      <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" />
      <Field label="Password" value={password} onChange={setPassword} secure />
      <Pressable onPress={() => setConsent((value) => !value)} style={[styles.card, { flexDirection: "row", gap: 10 }]}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.ink, backgroundColor: consent ? colors.ink : "transparent" }} />
        <Text style={[styles.text, { flex: 1 }]}>{CONSENT}</Text>
      </Pressable>
      <Link href="/privacy" style={styles.muted}>Read the draft notice</Link>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label="Create account"
        disabled={!consent}
        onPress={() => signUp(name, email, password, consent).then(() => router.replace("/")).catch((reason) => setError(reason.message))}
      />
    </ScrollView>
  );
}

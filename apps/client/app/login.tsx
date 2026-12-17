import { Link, Redirect } from "expo-router";
import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { Button, Field, Ghost, Screen } from "@/components/ui";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

const demos = [
  ["Alex Mercer", "alex.mercer@demo.coachapp.test"],
  ["Riley Chen", "riley.chen@demo.coachapp.test"],
  ["Jordan Hale", "jordan.hale@demo.coachapp.test"],
];

export default function LoginScreen() {
  const { token, signIn, signInDemo } = useSession();
  const [email, setEmail] = useState(demos[0][1]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  if (token) return <Redirect href="/" />;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Coach App</Text>
      <Text style={styles.muted}>The phone side. Your coach uses the desk. A password is eight characters or more. Local demo accounts open from the buttons when the desk has demo login switched on.</Text>
      <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" />
      <Field label="Password" value={password} onChange={setPassword} secure />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Sign in" onPress={() => signIn(email, password).catch((reason) => setError(reason.message))} />
      {demos.map(([name, address]) => (
        <Ghost key={address} label={name} onPress={() => { setEmail(address); signInDemo(address).catch((reason) => setError(reason.message)); }} />
      ))}
      <Link href="/signup" style={styles.text}>Create an account</Link>
      <Link href="/privacy" style={styles.muted}>Privacy notice</Link>
    </ScrollView>
  );
}

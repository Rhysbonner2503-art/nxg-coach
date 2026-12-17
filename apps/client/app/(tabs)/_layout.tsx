import { Redirect, Tabs } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

function Mark({ color, kind }: { color: string; kind: "home" | "train" | "food" | "check" | "you" }) {
  const line = { borderWidth: 1.5, borderColor: color };
  if (kind === "train") return <View style={{ width: 16, height: 8, borderRadius: 2, ...line }} />;
  if (kind === "food") return (
    <View style={{ gap: 3 }}>
      <View style={{ width: 14, height: 2, backgroundColor: color }} />
      <View style={{ width: 10, height: 2, backgroundColor: color }} />
      <View style={{ width: 14, height: 2, backgroundColor: color }} />
    </View>
  );
  if (kind === "check") return <View style={{ width: 14, height: 14, borderRadius: 3, ...line }} />;
  if (kind === "you") return <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: color }} />;
  return <View style={{ width: 16, height: 16, borderRadius: 8, ...line }} />;
}

export default function TabsLayout() {
  const { ready, token, me } = useSession();
  const [desk, setDesk] = useState(false);
  useEffect(() => {
    const path = (globalThis as { location?: { pathname?: string } }).location?.pathname ?? "";
    setDesk(path.startsWith("/phone"));
  }, []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!token) return <Redirect href="/login" />;
  return (
    <View style={{ flex: 1 }}>
      {desk ? <Text onPress={() => { (globalThis as { location?: { href: string } }).location!.href = "/clients"; }} style={{ backgroundColor: colors.card, color: colors.ink, textAlign: "center", padding: 10 }}>Coach desk</Text> : null}
      {me?.viewOnly ? <Text style={{ backgroundColor: "#2A2118", color: colors.amber, textAlign: "center", padding: 8 }}>Viewing as the athlete. Nothing here can be changed.</Text> : null}
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, height: 64, paddingBottom: 8, paddingTop: 6 },
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.muted,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color }) => <Mark color={String(color)} kind="home" /> }} />
        <Tabs.Screen name="train" options={{ title: "Train", tabBarIcon: ({ color }) => <Mark color={String(color)} kind="train" /> }} />
        <Tabs.Screen name="plan" options={{ title: "Nutrition", tabBarIcon: ({ color }) => <Mark color={String(color)} kind="food" /> }} />
        <Tabs.Screen name="check-in" options={{ title: "Check-In", tabBarIcon: ({ color }) => <Mark color={String(color)} kind="check" /> }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color }) => <Mark color={String(color)} kind="you" /> }} />
        <Tabs.Screen name="chat" options={{ href: null }} />
      </Tabs>
    </View>
  );
}

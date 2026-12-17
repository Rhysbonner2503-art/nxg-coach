import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "@/lib/session";

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === "web") {
      document.body.style.margin = "0";
      document.body.style.background = "#090B0E";
    }
  }, []);
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <View style={{ flex: 1, backgroundColor: "#090B0E", alignItems: "center" }}>
          <View style={{ flex: 1, width: "100%", maxWidth: 430, backgroundColor: "#090B0E" }}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: "#090B0E" },
                headerTintColor: "#F3F5F8",
                contentStyle: { backgroundColor: "#090B0E" },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen name="signup" options={{ title: "Create account" }} />
              <Stack.Screen name="privacy" options={{ title: "Privacy" }} />
              <Stack.Screen name="foods" options={{ title: "Log food" }} />
              <Stack.Screen name="daily" options={{ title: "Today's numbers" }} />
              <Stack.Screen name="workout" options={{ title: "Log workout" }} />
              <Stack.Screen name="supplements" options={{ title: "Supplements" }} />
              <Stack.Screen name="faq" options={{ title: "FAQs" }} />
              <Stack.Screen name="knowledge" options={{ title: "Knowledge" }} />
              <Stack.Screen name="cycle" options={{ title: "Cycle" }} />
              <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
              <Stack.Screen name="settings" options={{ title: "You" }} />
            </Stack>
          </View>
        </View>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

import { StyleSheet } from "react-native";

export const colors = {
  bg: "#090B0E",
  ink: "#F3F5F8",
  muted: "#8E98A8",
  line: "rgba(255,255,255,0.06)",
  card: "#11151B",
  raised: "#181E26",
  good: "#3DDC97",
  ice: "#7ED0FF",
  amber: "#E6A15C",
  red: "#E15B4A",
};

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 16, paddingBottom: 120, gap: 12 },
  h1: { color: colors.ink, fontSize: 32, fontWeight: "600", letterSpacing: -0.6 },
  h2: { color: colors.ink, fontSize: 18, fontWeight: "600" },
  text: { color: colors.ink, fontSize: 16, lineHeight: 22, fontVariant: ["tabular-nums"] },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  button: { backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 14, alignItems: "center", minHeight: 48 },
  buttonText: { color: colors.bg, fontWeight: "700" },
  ghost: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 12, alignItems: "center", minHeight: 44, backgroundColor: colors.raised },
  ghostText: { color: colors.ink },
  input: { backgroundColor: colors.raised, color: colors.ink, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12, fontSize: 16 },
  label: { color: colors.muted, fontSize: 13, marginBottom: 4 },
  banner: { backgroundColor: "#2A2118", color: colors.amber, padding: 10, textAlign: "center" },
  error: { color: colors.red },
});

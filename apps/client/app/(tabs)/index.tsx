import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ring } from "@/components/rings";
import { Card } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Home = {
  todayLabel: string;
  client: { name: string; goal: string | null; phase: string; targets: { steps: number; sleep: number; water: number } };
  checkin: { status: string; dueLabel: string; feedback: string | null } | null;
  daily: { steps: number | null; sleep_hours: number | null; water_ml: number | null; weight_kg: number | null; adherence: number | null; resting_hr: number | null } | null;
  workout: { name: string; logged: boolean; minutes: number; exercises: { name: string }[] } | null;
  dayPlan: { name: string; totals: { kcal: number; protein: number; carbs: number; fat: number } } | null;
  unreadMessages: number;
};

export default function TodayScreen() {
  const { token } = useSession();
  const [home, setHome] = useState<Home | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    api<Home>("client/home", { token }).then(setHome).catch((reason) => setError(reason.message));
  }, [token]);
  if (error) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.error}>{error}</Text></ScrollView>;
  if (!home) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.muted}>Loading today…</Text></ScrollView>;
  const first = home.client.name.split(" ")[0];
  const adherence = home.daily?.adherence == null ? null : home.daily.adherence <= 1 ? home.daily.adherence * 100 : home.daily.adherence;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.muted}>{home.todayLabel}</Text>
      <Text style={styles.h1}>{first}</Text>
      <Text style={styles.muted}>{home.client.phase} · {home.client.goal}</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Ring value={adherence} goal={100} label="Adherence" />
        <Ring value={home.daily?.steps} goal={home.client.targets.steps} label="Steps" />
        <Ring value={home.daily?.sleep_hours} goal={home.client.targets.sleep} label="Sleep" />
        <Ring value={home.checkin?.status === "submitted" || home.checkin?.status === "reviewed" ? 1 : 0} goal={1} label="Check-in" />
      </View>
      <Card>
        <Text style={styles.h2}>{home.workout ? home.workout.name : "Rest day"}</Text>
        <Text style={styles.muted}>{home.workout ? `${home.workout.exercises.length} exercises · about ${home.workout.minutes} min${home.workout.logged ? " · logged" : ""}` : "No session on the programme today."}</Text>
        <Link href="/train" style={styles.text}>Today's session</Link>
      </Card>
      <Card>
        <Text style={styles.h2}>Check-in</Text>
        <Text style={styles.text}>{home.checkin ? `${home.checkin.status} · ${home.checkin.dueLabel}` : "None yet"}</Text>
        {home.checkin?.feedback ? <Text style={styles.muted}>{home.checkin.feedback}</Text> : null}
        <Link href="/check-in" style={styles.text}>Open check-in</Link>
      </Card>
      <Card>
        <Text style={styles.h2}>Health</Text>
        <Text style={styles.text}>Weight {home.daily?.weight_kg ?? "—"} kg</Text>
        <Text style={styles.text}>Steps {home.daily?.steps ?? "—"}</Text>
        <Text style={styles.text}>Sleep {home.daily?.sleep_hours ?? "—"} h</Text>
        <Text style={styles.text}>Resting HR {home.daily?.resting_hr ?? "—"}</Text>
        {home.dayPlan ? <Text style={styles.muted}>{home.dayPlan.name} · {home.dayPlan.totals.kcal} kcal · P {home.dayPlan.totals.protein}</Text> : null}
        <Link href="/daily" style={styles.text}>Update numbers</Link>
      </Card>
      <Link href="/chat" style={styles.text}>Messages {home.unreadMessages ? `(${home.unreadMessages})` : ""}</Link>
    </ScrollView>
  );
}

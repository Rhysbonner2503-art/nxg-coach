import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SessionLog } from "@/components/session-log";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Programme = {
  name: string;
  focus: string | null;
  todayWeekday: number;
  workouts: { id: string; name: string; weekday: number | null; minutes: number; exercises: { name: string; sets: { id: string }[] }[] }[];
} | null;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function TrainScreen() {
  const { token } = useSession();
  const [programme, setProgramme] = useState<Programme>(undefined as unknown as Programme);
  useEffect(() => {
    if (!token) return;
    api<Programme>("client/programme", { token }).then(setProgramme);
  }, [token]);
  if (!programme) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.muted}>{programme === null ? "No programme yet." : "Loading…"}</Text></ScrollView>;
  const today = programme.workouts.find((workout) => workout.weekday === programme.todayWeekday);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>{programme.name}</Text>
      <Text style={styles.muted}>{programme.focus}</Text>
      {today ? <SessionLog workoutId={today.id} /> : <Text style={styles.muted}>Rest day. No session on the programme today.</Text>}
      {programme.workouts.filter((workout) => workout.id !== today?.id).map((workout) => (
        <View key={workout.id} style={styles.card}>
          <Text style={styles.h2}>{workout.name}</Text>
          <Text style={styles.muted}>{workout.weekday == null ? "Any day" : DAYS[workout.weekday]} · {workout.exercises.length} exercises · {workout.minutes} min</Text>
          <Link href={{ pathname: "/workout", params: { id: workout.id } }} style={styles.text}>Open session</Link>
        </View>
      ))}
    </ScrollView>
  );
}

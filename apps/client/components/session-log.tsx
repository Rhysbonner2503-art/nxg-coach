import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatRest, lastSetLine, REST_PRESETS } from "@/lib/telemetry";
import { colors, styles } from "@/lib/theme";

type SetRow = { id: string; set_number: number; reps_min: number | null; reps_max: number | null };
type Exercise = { id: string; exercise_id: string; name: string; note: string | null; sets: SetRow[] };
type Programme = {
  workouts: { id: string; name: string; exercises: Exercise[] }[];
  history: { exercise_id: string; log_date: string; set_number: number; reps: number | null; weight_kg: number | null }[];
};

export function SessionLog({ workoutId }: { workoutId: string }) {
  const { token, me } = useSession();
  const [workout, setWorkout] = useState<Programme["workouts"][number] | null>(null);
  const [history, setHistory] = useState<Programme["history"]>([]);
  const [values, setValues] = useState<Record<string, { reps: string; weight: string }>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [left, setLeft] = useState(0);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setLeft((value) => (value <= 0 ? 0 : value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token || !workoutId) return;
    api<Programme>("client/programme", { token }).then((programme) => {
      const found = programme.workouts.find((item) => item.id === workoutId) ?? null;
      setWorkout(found);
      setHistory(programme.history);
      const next: Record<string, { reps: string; weight: string }> = {};
      found?.exercises.forEach((exercise) => {
        exercise.sets.forEach((set) => {
          const last = programme.history.find((row) => row.exercise_id === exercise.exercise_id && row.set_number === set.set_number);
          next[set.id] = { reps: last?.reps == null ? "" : String(last.reps), weight: last?.weight_kg == null ? "" : String(last.weight_kg) };
        });
      });
      setValues(next);
    }).catch((reason) => setError(reason.message));
  }, [token, workoutId]);

  if (!workout) return <Text style={styles.muted}>{error || "Loading the session…"}</Text>;
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.h1}>{workout.name}</Text>
      {workout.exercises.map((exercise) => (
        <View key={exercise.id} style={styles.card}>
          <Text style={styles.h2}>{exercise.name}</Text>
          {exercise.note ? <Text style={styles.muted}>{exercise.note}</Text> : null}
          {exercise.sets.map((set) => {
            const last = history.find((row) => row.exercise_id === exercise.exercise_id && row.set_number === set.set_number);
            const ticked = Boolean(done[set.id]);
            return (
              <View key={set.id} style={{ gap: 6 }}>
                <View style={styles.row}>
                  <Text style={styles.muted}>Set {set.set_number} · {set.reps_min}–{set.reps_max}</Text>
                  <Text style={styles.muted}>{lastSetLine(last?.weight_kg ?? null, last?.reps ?? null)}</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setDone((current) => ({ ...current, [set.id]: !current[set.id] }));
                      setLeft(90);
                    }}
                    style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: ticked ? colors.good : colors.line, backgroundColor: ticked ? colors.good : colors.raised, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ color: ticked ? colors.bg : colors.ink }}>{ticked ? "✓" : ""}</Text>
                  </Pressable>
                  <TextInput
                    value={values[set.id]?.weight ?? ""}
                    onChangeText={(weight) => setValues((current) => ({ ...current, [set.id]: { reps: current[set.id]?.reps ?? "", weight } }))}
                    placeholder="kg"
                    placeholderTextColor={colors.muted}
                    keyboardType="decimal-pad"
                    style={[styles.input, { flex: 1, minWidth: 0 }]}
                  />
                  <TextInput
                    value={values[set.id]?.reps ?? ""}
                    onChangeText={(reps) => setValues((current) => ({ ...current, [set.id]: { weight: current[set.id]?.weight ?? "", reps } }))}
                    placeholder="reps"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    style={[styles.input, { width: 84 }]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.card}>
        <Text style={styles.h2}>Rest {left > 0 ? formatRest(left) : ""}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {REST_PRESETS.map((seconds) => (
            <Pressable key={seconds} onPress={() => setLeft(seconds)} style={styles.ghost}>
              <Text style={styles.ghostText}>{seconds}s</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {saved ? <Text style={styles.muted}>{saved}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {me?.viewOnly ? <Text style={styles.muted}>View only.</Text> : (
        <Button label="Save session" onPress={() => {
          if (!token) return;
          const sets = workout.exercises.flatMap((exercise) => exercise.sets.map((set) => ({
            exerciseId: exercise.exercise_id,
            setNumber: set.set_number,
            reps: values[set.id]?.reps ? Number(values[set.id].reps) : null,
            weightKg: values[set.id]?.weight ? Number(values[set.id].weight) : null,
          })));
          api("client/workout", { token, body: { workoutId: workout.id, sets } })
            .then(() => setSaved("Saved for today."))
            .catch((reason) => setError(reason.message));
        }} />
      )}
    </View>
  );
}

export function SessionScreen({ workoutId }: { workoutId: string }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <SessionLog workoutId={workoutId} />
    </ScrollView>
  );
}

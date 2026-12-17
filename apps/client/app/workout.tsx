import { useLocalSearchParams } from "expo-router";
import { SessionScreen } from "@/components/session-log";

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SessionScreen workoutId={id ?? ""} />;
}

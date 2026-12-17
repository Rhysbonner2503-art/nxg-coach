import { useEffect, useState } from "react";
import { ScrollView, Text } from "react-native";
import { Button, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatUk } from "@/lib/dates";
import { styles } from "@/lib/theme";

type Day = { log_date: string; steps: number | null; sleep_hours: number | null; water_ml: number | null; weight_kg: number | null; adherence: number | null; cardio_min: number | null; soreness: number | null; energy: number | null; resting_hr?: number | null };

export default function DailyScreen() {
  const { token, me } = useSession();
  const [today, setToday] = useState("");
  const [form, setForm] = useState({ steps: "", sleepHours: "", waterMl: "", weightKg: "", adherence: "", cardioMin: "", soreness: "", energy: "", restingHr: "" });
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<{ today: string; daily: Day | null }>("client/home", { token }),
      api<Day[]>("client/daily", { token }),
    ]).then(([home]) => {
      setToday(home.today);
      const day = home.daily;
      if (!day) return;
      setForm({
        steps: day.steps == null ? "" : String(day.steps),
        sleepHours: day.sleep_hours == null ? "" : String(day.sleep_hours),
        waterMl: day.water_ml == null ? "" : String(day.water_ml),
        weightKg: day.weight_kg == null ? "" : String(day.weight_kg),
        adherence: day.adherence == null ? "" : String(day.adherence),
        cardioMin: day.cardio_min == null ? "" : String(day.cardio_min),
        soreness: day.soreness == null ? "" : String(day.soreness),
        energy: day.energy == null ? "" : String(day.energy),
        restingHr: day.resting_hr == null ? "" : String(day.resting_hr),
      });
    }).catch((reason) => setError(reason.message));
  }, [token]);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const num = (value: string) => value.trim() === "" ? null : Number(value);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Today's numbers</Text>
      <Text style={styles.muted}>{today ? formatUk(today) : ""}. Weight, steps and sleep are numbers, so they can be graphed.</Text>
      <Text style={styles.muted}>Apple Health and Health Connect need a device build and permission before they can read steps, weight, sleep and resting heart rate. Until then, type the numbers, or sync a labelled sample.</Text>
      <Field label="Weight (kg)" value={form.weightKg} onChange={set("weightKg")} keyboard="decimal-pad" />
      <Field label="Steps" value={form.steps} onChange={set("steps")} keyboard="numeric" />
      <Field label="Sleep (hours)" value={form.sleepHours} onChange={set("sleepHours")} keyboard="decimal-pad" />
      <Field label="Resting heart rate" value={form.restingHr} onChange={set("restingHr")} keyboard="numeric" />
      <Field label="Water (ml, same total as the drink taps)" value={form.waterMl} onChange={set("waterMl")} keyboard="numeric" />
      <Field label="Cardio (minutes)" value={form.cardioMin} onChange={set("cardioMin")} keyboard="numeric" />
      <Field label="Soreness (1–10)" value={form.soreness} onChange={set("soreness")} keyboard="numeric" />
      <Field label="Energy (1–10)" value={form.energy} onChange={set("energy")} keyboard="numeric" />
      <Field label="Plan adherence (0–100)" value={form.adherence} onChange={set("adherence")} keyboard="numeric" />
      {saved ? <Text style={styles.muted}>{saved}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {me?.viewOnly ? <Text style={styles.muted}>View only.</Text> : (
        <>
        <Button label="Sync a sample" onPress={() => {
          if (!token || !today) return;
          api<{ sample: { steps: number; weightKg: number; sleepHours: number; restingHr: number } }>("client/health", { token, body: { mock: true, date: today } }).then((result) => {
            setForm((current) => ({
              ...current,
              steps: String(result.sample.steps),
              weightKg: String(result.sample.weightKg),
              sleepHours: String(result.sample.sleepHours),
              restingHr: String(result.sample.restingHr),
            }));
            setSaved("Sample written from the dev health adapter.");
          }).catch((reason) => setError(reason.message));
        }} />
        <Button label="Save" onPress={() => {
          if (!token) return;
          api("client/daily", { token, body: {
            date: today,
            steps: num(form.steps),
            sleepHours: num(form.sleepHours),
            waterMl: num(form.waterMl),
            weightKg: num(form.weightKg),
            adherence: num(form.adherence),
            cardioMin: num(form.cardioMin),
            soreness: num(form.soreness),
            energy: num(form.energy),
          } }).then(() => {
            if (!token || form.restingHr.trim() === "") {
              setSaved("Saved.");
              return;
            }
            return api("client/health", { token, body: { date: today, restingHr: num(form.restingHr), source: "mock" } }).then(() => setSaved("Saved."));
          }).catch((reason) => setError(reason.message));
        }} />
        </>
      )}
    </ScrollView>
  );
}

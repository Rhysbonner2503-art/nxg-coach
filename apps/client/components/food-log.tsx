import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Button, Field, Ghost } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { styles } from "@/lib/theme";

type Food = { id: string; name: string; state: string; canonicalKcal: number; protein_g: number; carbs_g: number; fat_g: number; basis_label: string };
type Log = { foods: { id: string; name: string; amountLabel: string; kcal: number }[]; totals: { kcal: number; protein: number; carbs: number; fat: number } };
const DEMOS = ["5000111000016", "5000111000023", "5000111000030", "5000111000047", "5000111000054"];

export function FoodLog({ mealName = "Lunch" }: { mealName?: string }) {
  const { token, me } = useSession();
  const [query, setQuery] = useState("");
  const [code, setCode] = useState("");
  const [foods, setFoods] = useState<Food[]>([]);
  const [picked, setPicked] = useState<Food | null>(null);
  const [amount, setAmount] = useState("100");
  const [meal, setMeal] = useState(mealName);
  const [date, setDate] = useState("");
  const [log, setLog] = useState<Log | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    api<{ today: string }>("client/home", { token }).then((home) => {
      setDate(home.today);
      return api<Log>(`client/food-log?date=${home.today}`, { token });
    }).then(setLog).catch((reason) => setError(reason.message));
  }, [token]);

  function search() {
    if (!token) return;
    api<Food[]>(`client/foods?q=${encodeURIComponent(query)}`, { token }).then(setFoods).catch((reason) => setError(reason.message));
  }
  function lookup(value: string) {
    if (!token || !value.trim()) {
      setError("Type a barcode, then look it up.");
      return;
    }
    api<Food | null>(`client/barcode?code=${encodeURIComponent(value.trim())}`, { token }).then((food) => {
      if (!food) setError("No demo food has that barcode. Try one of the codes below, or search by name.");
      else { setPicked(food); setError(""); }
    }).catch((reason) => setError(reason.message));
  }
  async function scan() {
    if (Platform.OS !== "web" || !("BarcodeDetector" in window)) {
      setError("This browser has no barcode detector. Type a code instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      const detector = new (window as unknown as { BarcodeDetector: new () => { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector();
      const found = await detector.detect(video);
      stream.getTracks().forEach((track) => track.stop());
      if (found[0]) lookup(found[0].rawValue);
      else setError("No barcode in the frame. Type one instead.");
    } catch {
      setError("The camera was blocked. Type a code instead.");
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.h2}>Log food</Text>
      <Text style={styles.muted}>Type a food, or type a barcode. The amount is in the unit on the food, usually grams.</Text>
      {log ? <Text style={styles.muted}>Today {log.totals.kcal} kcal · P {log.totals.protein} · C {log.totals.carbs} · F {log.totals.fat}</Text> : null}
      {log?.foods.map((food) => <Text key={food.id} style={styles.text}>{food.name} · {food.amountLabel} · {food.kcal} kcal</Text>)}
      <Field label="Search the library" value={query} onChange={setQuery} />
      <Button label="Search" onPress={search} />
      {foods.map((food) => (
        <Text key={food.id} onPress={() => setPicked(food)} style={styles.text}>{food.name} · {food.state} · {food.canonicalKcal} kcal / {food.basis_label}</Text>
      ))}
      <Field label="Barcode" value={code} onChange={setCode} keyboard="numeric" />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Ghost label="Look up the code" onPress={() => lookup(code)} />
        <Ghost label="Scan" onPress={scan} />
      </View>
      <Text style={styles.muted}>Demo codes, if the camera cannot read one: {DEMOS.join(", ")}</Text>
      {picked ? (
        <View style={styles.card}>
          <Text style={styles.h2}>{picked.name}</Text>
          <Text style={styles.muted}>{picked.protein_g} protein · {picked.carbs_g} carbs · {picked.fat_g} fat per {picked.basis_label}. Calories follow 4 / 4 / 9.</Text>
          <Field label="Amount" value={amount} onChange={setAmount} keyboard="decimal-pad" />
          <Field label="Meal" value={meal} onChange={setMeal} />
          {me?.viewOnly ? <Text style={styles.muted}>View only.</Text> : (
            <Button label="Add" onPress={() => {
              if (!token) return;
              api("client/food-log", { token, body: { date, foodId: picked.id, amount: Number(amount), mealName: meal } })
                .then(() => api<Log>(`client/food-log?date=${date}`, { token }))
                .then((next) => { setLog(next); setError(""); })
                .catch((reason) => setError(reason.message));
            }} />
          )}
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

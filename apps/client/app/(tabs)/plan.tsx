import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { FoodLog } from "@/components/food-log";
import { HydrationPanel } from "@/components/hydration";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { equivalentAmount } from "@/lib/telemetry";
import { colors, styles } from "@/lib/theme";

type FoodLine = { id: string; name: string; amountLabel: string; kcal: number; protein: number; carbs: number; fat: number };
type Plan = {
  name: string;
  notes: string | null;
  days: {
    name: string;
    computed: { kcal: number; protein: number; carbs: number; fat: number };
    meals: { name: string; totals: { kcal: number; protein: number; carbs: number; fat: number }; foods: FoodLine[] }[];
  }[];
} | null;
type LibraryFood = { id: string; name: string; canonicalKcal: number; basis_qty: number; basis_label: string };

function Bar({ protein, carbs, fat }: { protein: number; carbs: number; fat: number }) {
  const p = protein * 4;
  const c = carbs * 4;
  const f = fat * 9;
  const total = p + c + f || 1;
  return (
    <View style={{ flexDirection: "row", height: 8, borderRadius: 99, overflow: "hidden", backgroundColor: colors.raised }}>
      <View style={{ width: `${(p / total) * 100}%`, backgroundColor: colors.good }} />
      <View style={{ width: `${(c / total) * 100}%`, backgroundColor: colors.ice }} />
      <View style={{ width: `${(f / total) * 100}%`, backgroundColor: colors.amber }} />
    </View>
  );
}

export default function PlanScreen() {
  const { token, me } = useSession();
  const [plan, setPlan] = useState<Plan>(undefined as unknown as Plan);
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState("");
  const [swap, setSwap] = useState<FoodLine | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<LibraryFood[]>([]);
  const [note, setNote] = useState("");
  const [meals, setMeals] = useState<{ meals: { label: string; time: string }[] } | null>(null);
  useEffect(() => {
    if (!token) return;
    api<Plan>("client/plan", { token }).then((value) => { setPlan(value); setDay(0); });
    api<{ meals: { label: string; time: string }[] } | null>("client/meals", { token }).then(setMeals).catch(() => setMeals(null));
  }, [token]);
  if (plan === undefined as unknown as Plan) return null;
  if (!plan) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.muted}>No meal plan yet.</Text></ScrollView>;
  const current = plan.days[day] ?? plan.days[0];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Nutrition</Text>
      <Text style={styles.muted}>{plan.name}</Text>
      {meals?.meals?.length ? <Text style={styles.muted}>{meals.meals.map((meal) => `${meal.label} ${meal.time}`).join(" · ")}</Text> : null}
      {token ? <HydrationPanel token={token} /> : null}
      <Link href="/knowledge" style={styles.text}>Knowledge bank</Link>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {plan.days.map((item, index) => (
          <Text key={item.name} onPress={() => setDay(index)} style={{ color: index === day ? colors.bg : colors.ink, backgroundColor: index === day ? colors.ink : colors.card, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, overflow: "hidden" }}>{item.name}</Text>
        ))}
      </View>
      <Text style={styles.h2}>{current.computed.kcal} kcal</Text>
      <Bar protein={current.computed.protein} carbs={current.computed.carbs} fat={current.computed.fat} />
      <Text style={styles.muted}>P {current.computed.protein} · C {current.computed.carbs} · F {current.computed.fat}</Text>
      {current.meals.map((meal) => (
        <View key={meal.name} style={styles.card}>
          <Pressable onPress={() => setOpen(open === meal.name ? "" : meal.name)}>
            <Text style={styles.h2}>{meal.name}</Text>
            <Text style={styles.muted}>{meal.totals.kcal} kcal · P {meal.totals.protein} · C {meal.totals.carbs} · F {meal.totals.fat}</Text>
            <Bar protein={meal.totals.protein} carbs={meal.totals.carbs} fat={meal.totals.fat} />
          </Pressable>
          {open === meal.name ? meal.foods.map((food) => (
            <View key={food.id} style={{ gap: 4 }}>
              <Text style={styles.text}>{food.name}</Text>
              <Text style={styles.muted}>{food.amountLabel} · {food.kcal} kcal</Text>
              <Text style={styles.text} onPress={() => { setSwap(food); setHits([]); setNote(""); }}>Swap, same calories</Text>
            </View>
          )) : null}
        </View>
      ))}
      {swap ? (
        <View style={styles.card}>
          <Text style={styles.h2}>Swap {swap.name}</Text>
          <Text style={styles.muted}>Keeps {swap.kcal} kcal. The coach plan stays as written. This logs the replacement.</Text>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search the library" placeholderTextColor={colors.muted} style={styles.input} />
          <Text style={styles.text} onPress={() => token && api<LibraryFood[]>(`client/foods?q=${encodeURIComponent(query)}`, { token }).then(setHits)}>Search</Text>
          {hits.map((hit) => {
            const amount = equivalentAmount(swap.kcal, hit.canonicalKcal, hit.basis_qty);
            return (
              <View key={hit.id} style={{ gap: 4 }}>
                <Text style={styles.text}>{hit.name}</Text>
                <Text style={styles.muted}>{amount == null ? "No calorie match" : `${amount} ${hit.basis_label}`}</Text>
                {amount != null && !me?.viewOnly ? (
                  <Text style={styles.text} onPress={() => {
                    if (!token) return;
                    api<{ today: string }>("client/home", { token }).then((home) => api("client/food-log", { token, body: { date: home.today, foodId: hit.id, amount, mealName: open || "Lunch" } })).then(() => setNote("Logged at the same calories.")).catch((reason) => setNote(reason.message));
                  }}>Log this amount</Text>
                ) : null}
              </View>
            );
          })}
          {note ? <Text style={styles.muted}>{note}</Text> : null}
        </View>
      ) : null}
      <FoodLog mealName={current.meals[0]?.name ?? "Lunch"} />
    </ScrollView>
  );
}

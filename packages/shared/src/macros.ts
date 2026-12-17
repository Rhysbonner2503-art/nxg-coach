/**
 * One food, one set of macros. Plans store a food id and an amount.
 * Calories always come from 4 × protein + 4 × carbs + 9 × fat.
 * Label calories from a pack are kept only so the library can show a drift.
 */

export type FoodState = "raw" | "cooked" | "dry" | "as_sold";
export type BasisUnit = "g" | "ml" | "each";

export type FoodValues = {
  id: string;
  name: string;
  category: string;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number | null;
  basis_qty: number;
  basis_unit: BasisUnit;
  basis_label: string;
  state: FoodState;
  label_kcal: number | null;
};

export type MacroTotals = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
};

export type MealLine = {
  food: FoodValues;
  amount: number;
};

export type DayInput = {
  name: string;
  meals: { name: string; lines: MealLine[] }[];
  claimed: MacroTotals | null;
};

export type DayCheck = {
  name: string;
  computed: MacroTotals;
  claimed: MacroTotals | null;
  mismatches: string[];
  weighing: { food: string; message: string }[];
  totalsOk: boolean;
  weighingOk: boolean;
};

export type PlanCheck = {
  ok: boolean;
  totalsOk: boolean;
  weighingOk: boolean;
  days: DayCheck[];
};

export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
  return 4 * protein + 4 * carbs + 9 * fat;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function roundKcal(value: number): number {
  return Math.round(value);
}

export function emptyTotals(): MacroTotals {
  return { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
}

export function scaleFood(food: FoodValues, amount: number): MacroTotals {
  const factor = amount / food.basis_qty;
  const protein = food.protein_g * factor;
  const carbs = food.carbs_g * factor;
  const fat = food.fat_g * factor;
  const fibre = (food.fibre_g ?? 0) * factor;
  return {
    protein,
    carbs,
    fat,
    fibre,
    kcal: kcalFromMacros(protein, carbs, fat),
  };
}

export function addTotals(a: MacroTotals, b: MacroTotals): MacroTotals {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fibre: a.fibre + b.fibre,
  };
}

export function sumLines(lines: MealLine[]): MacroTotals {
  return lines.reduce((sum, line) => addTotals(sum, scaleFood(line.food, line.amount)), emptyTotals());
}

export function presentTotals(raw: MacroTotals): MacroTotals {
  return {
    kcal: roundKcal(raw.kcal),
    protein: round1(raw.protein),
    carbs: round1(raw.carbs),
    fat: round1(raw.fat),
    fibre: round1(raw.fibre),
  };
}

/** Canonical kcal for the food's own basis (per 100 g, per item, and so on). */
export function canonicalKcal(food: FoodValues): number {
  return roundKcal(kcalFromMacros(food.protein_g, food.carbs_g, food.fat_g));
}

/** Null when the pack label already matches 4/4/9 within 1 kcal. */
export function labelKcalDrift(food: FoodValues): number | null {
  if (food.label_kcal == null) return null;
  const canonical = canonicalKcal(food);
  if (Math.abs(canonical - food.label_kcal) <= 1) return null;
  return canonical;
}

export function macroSplit(totals: MacroTotals): { protein: number; carbs: number; fat: number } {
  const kcal = kcalFromMacros(totals.protein, totals.carbs, totals.fat);
  if (kcal <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return {
    protein: (4 * totals.protein) / kcal,
    carbs: (4 * totals.carbs) / kcal,
    fat: (9 * totals.fat) / kcal,
  };
}

const TOLERANCE = { kcal: 1, grams: 0.5 };

function diffField(label: string, claimed: number, computed: number, tolerance: number): string | null {
  if (Math.abs(claimed - computed) > tolerance) {
    return `${label} is stated as ${claimed} but the foods add up to ${computed}`;
  }
  return null;
}

export function checkDay(day: DayInput, weighingFor: (food: FoodValues) => string | null): DayCheck {
  const raw = day.meals.reduce((sum, meal) => addTotals(sum, sumLines(meal.lines)), emptyTotals());
  const computed = presentTotals(raw);
  const mismatches: string[] = [];
  if (day.claimed) {
    const fields: [string, number, number, number][] = [
      ["Calories", day.claimed.kcal, computed.kcal, TOLERANCE.kcal],
      ["Protein", day.claimed.protein, computed.protein, TOLERANCE.grams],
      ["Carbs", day.claimed.carbs, computed.carbs, TOLERANCE.grams],
      ["Fat", day.claimed.fat, computed.fat, TOLERANCE.grams],
    ];
    for (const [label, claimed, actual, tolerance] of fields) {
      const message = diffField(label, claimed, actual, tolerance);
      if (message) mismatches.push(`${day.name}: ${message}`);
    }
  }
  const weighing: { food: string; message: string }[] = [];
  const seen = new Set<string>();
  for (const meal of day.meals) {
    for (const line of meal.lines) {
      const message = weighingFor(line.food);
      if (message && !seen.has(line.food.id)) {
        seen.add(line.food.id);
        weighing.push({ food: line.food.name, message });
      }
    }
  }
  return {
    name: day.name,
    computed,
    claimed: day.claimed,
    mismatches,
    weighing,
    totalsOk: mismatches.length === 0,
    weighingOk: weighing.length === 0,
  };
}

export function checkPlan(days: DayInput[], weighingFor: (food: FoodValues) => string | null = () => null): PlanCheck {
  const checked = days.map((day) => checkDay(day, weighingFor));
  const totalsOk = checked.every((day) => day.totalsOk);
  const weighingOk = checked.every((day) => day.weighingOk);
  return { ok: totalsOk && weighingOk, totalsOk, weighingOk, days: checked };
}

export function formatAmount(food: FoodValues, amount: number): string {
  if (food.basis_unit === "each") {
    const noun = food.basis_label.replace(/^\d+(?:\.\d+)?\s*/, "");
    const shown = Number.isInteger(amount) ? String(amount) : String(round1(amount));
    const word = amount === 1 || noun.endsWith("s") ? noun : `${noun}s`;
    return `${shown} ${word}`;
  }
  const unit = food.basis_unit === "ml" ? "ml" : "g";
  const shown = Number.isInteger(amount) ? String(amount) : String(round1(amount));
  return `${shown} ${unit}`;
}

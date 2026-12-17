export type MealSlot = { index: number; label: string; time: string };
export type ReminderKind = "eat" | "nudge";

const MEAL_ALIASES = ["breakfast", "lunch", "snack", "dinner", "supper"];

export function minutesOf(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function clockOf(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** First meal at wake, last meal three hours before sleep, the rest spaced evenly. */
export function spacedMeals(wake: string, sleep: string, count: number): MealSlot[] {
  const meals = Math.min(6, Math.max(2, Math.round(count) || 4));
  const start = minutesOf(wake) ?? 8 * 60;
  let end = (minutesOf(sleep) ?? 23 * 60) - 180;
  if (end <= start + (meals - 1) * 45) end = start + (meals - 1) * 180;
  const step = (end - start) / (meals - 1);
  return Array.from({ length: meals }, (_, index) => ({
    index: index + 1,
    label: `Meal ${index + 1}`,
    time: clockOf(start + step * index),
  }));
}

/** Eat in the first 15 minutes. Nudge in the next 15, and only if the meal is still unlogged. */
export function reminderSlot(now: string, mealTime: string): ReminderKind | null {
  const current = minutesOf(now);
  const meal = minutesOf(mealTime);
  if (current == null || meal == null) return null;
  const delta = current - meal;
  if (delta >= 0 && delta < 15) return "eat";
  if (delta >= 15 && delta < 30) return "nudge";
  return null;
}

export function mealLogged(meal: MealSlot, names: string[]): boolean {
  const wanted = new Set([meal.label.toLowerCase(), MEAL_ALIASES[meal.index - 1]].filter(Boolean));
  return names.some((name) => wanted.has(name.trim().toLowerCase()));
}

export function eatCopy(meal: MealSlot): { title: string; body: string } {
  return { title: meal.label, body: `Time for ${meal.label} — keep your meals evenly spaced.` };
}

export function nudgeCopy(meal: MealSlot): { title: string; body: string } {
  return { title: `Log ${meal.label}`, body: `Quick nudge: log ${meal.label} so your macros stay on track.` };
}

export function londonTime(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
}

const TIMES_A_WEEK: Record<string, number> = {
  "once a week": 1,
  "twice a week": 2,
  "three times a week": 3,
  "every other day": 3.5,
  "every day": 7,
  daily: 7,
};

/** Weekly milligrams for a mg dose. IU and mcg stay out of the mg total. */
export function weeklyMg(dose: string, frequency: string, unit = "mg"): number | null {
  if (unit.trim().toLowerCase() !== "mg") return null;
  const amount = Number(/^(\d+(?:\.\d+)?)/.exec(dose.trim())?.[1]);
  const times = TIMES_A_WEEK[frequency.trim().toLowerCase()];
  if (!Number.isFinite(amount) || times == null) return null;
  return Math.round(amount * times * 10) / 10;
}

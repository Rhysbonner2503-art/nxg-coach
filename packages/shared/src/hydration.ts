import { clockOf, minutesOf } from "./meals.js";

export type DrinkKind = "coffee" | "tea" | "juice" | "water";

export type DrinkPreset = {
  kind: DrinkKind;
  label: string;
  ml: number;
  caffeineMg: number;
};

export const DRINK_PRESETS: DrinkPreset[] = [
  { kind: "coffee", label: "1 coffee", ml: 250, caffeineMg: 95 },
  { kind: "tea", label: "1 tea", ml: 250, caffeineMg: 45 },
  { kind: "juice", label: "1 sugar-free can of juice", ml: 330, caffeineMg: 0 },
];

export const WATER_PRESETS = [
  { label: "250ml", ml: 250 },
  { label: "500ml", ml: 500 },
  { label: "750ml", ml: 750 },
  { label: "1L", ml: 1000 },
  { label: "1.5L", ml: 1500 },
  { label: "2L", ml: 2000 },
];

export function presetFor(kind: string): DrinkPreset | null {
  return DRINK_PRESETS.find((item) => item.kind === kind) ?? null;
}

/** Tea, coffee and sugar-free juice count only when the coach leaves the toggle on. Plain water always counts. */
export function countsTowardWater(kind: string, countFluids: boolean): boolean {
  if (kind === "water") return true;
  if (!countFluids) return false;
  return kind === "coffee" || kind === "tea" || kind === "juice";
}

export function caffeineCutoff(sleep = "23:00"): string {
  const minutes = minutesOf(sleep);
  if (minutes == null) return "16:00";
  return clockOf(minutes - 7 * 60);
}

export function pastCutoff(clock: string, cutoff: string): boolean {
  const now = minutesOf(clock);
  const line = minutesOf(cutoff);
  if (now == null || line == null) return false;
  return now >= line;
}

export function caffeineNote(cutoff: string, late: boolean): string {
  return late
    ? `Past ${cutoff}. That is inside the 7 hours before bed, so more caffeine now can make it harder to fall asleep and stay asleep.`
    : `Finish caffeine by ${cutoff}, 7 hours before bed.`;
}

export function hydrationTotals(logs: { kind: string; ml: number; caffeineMg: number }[], countFluids: boolean) {
  let ml = 0;
  let caffeineMg = 0;
  for (const log of logs) {
    if (countsTowardWater(log.kind, countFluids)) ml += log.ml;
    caffeineMg += log.caffeineMg;
  }
  return { ml, caffeineMg };
}

export function adherence(ml: number, targetMl: number): number {
  if (!(targetMl > 0)) return 0;
  return Math.round((ml / targetMl) * 1000) / 1000;
}

export function averageCaffeine(days: number[]): number {
  if (days.length === 0) return 0;
  return Math.round(days.reduce((sum, value) => sum + value, 0) / days.length);
}

export function litresLabel(ml: number): string {
  const litres = ml / 1000;
  return `${Number.isInteger(litres) ? litres.toFixed(1) : litres.toFixed(2).replace(/0$/, "")} L`;
}

export const REST_PRESETS = [60, 90, 120, 180] as const;

export function ringFraction(value: number | null | undefined, goal: number): number {
  if (value == null || !Number.isFinite(value) || !(goal > 0)) return 0;
  return Math.min(1, Math.max(0, value / goal));
}

export function adherencePercent(parts: { ratio: number | null }[]): number | null {
  const usable = parts.map((part) => part.ratio).filter((ratio): ratio is number => ratio != null && Number.isFinite(ratio));
  if (usable.length === 0) return null;
  const mean = usable.reduce((sum, ratio) => sum + ratio, 0) / usable.length;
  return Math.round(Math.min(1, Math.max(0, mean)) * 100);
}

export function formatRest(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remain = safe % 60;
  return `${minutes}:${String(remain).padStart(2, "0")}`;
}

export function lastSetLine(weightKg: number | null, reps: number | null): string {
  if (weightKg == null && reps == null) return "No earlier set";
  const weight = weightKg == null ? "—" : `${weightKg} kg`;
  const repsLabel = reps == null ? "—" : String(reps);
  return `${weight} × ${repsLabel}`;
}

/** Amount of a replacement food that keeps the same calories as the line it replaces. */
export function equivalentAmount(targetKcal: number, kcalPerBasis: number, basisQty: number): number | null {
  if (!(targetKcal > 0) || !(kcalPerBasis > 0) || !(basisQty > 0)) return null;
  return Math.round((targetKcal / kcalPerBasis) * basisQty * 10) / 10;
}

/** Keep in step with packages/shared/src/telemetry.ts. The phone bundle does not import the shared package. */

export const REST_PRESETS = [60, 90, 120, 180] as const;

export function formatRest(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function lastSetLine(weightKg: number | null, reps: number | null): string {
  if (weightKg == null && reps == null) return "No earlier set";
  return `${weightKg == null ? "—" : `${weightKg} kg`} × ${reps == null ? "—" : reps}`;
}

export function equivalentAmount(targetKcal: number, kcalPerBasis: number, basisQty: number): number | null {
  if (!(targetKcal > 0) || !(kcalPerBasis > 0) || !(basisQty > 0)) return null;
  return Math.round((targetKcal / kcalPerBasis) * basisQty * 10) / 10;
}

export function ringPercent(value: number | null | undefined, goal: number): number {
  if (value == null || !Number.isFinite(value) || !(goal > 0)) return 0;
  return Math.round(Math.min(1, Math.max(0, value / goal)) * 100);
}

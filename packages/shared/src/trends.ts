import { addDays, weekdayMon0 } from "./dates.js";

export type Point = { date: string; value: number | null };

export function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function valuesBetween(points: Point[], from: string, to: string): number[] {
  return points
    .filter((point) => point.date >= from && point.date <= to && point.value != null)
    .map((point) => point.value as number);
}

export type WindowStats = {
  latest: number | null;
  latestDate: string | null;
  avg: number | null;
  high: number | null;
  low: number | null;
  priorAvg: number | null;
  delta: number | null;
};

/** Stats for the last `days` calendar days ending on `today`, compared with the window before. */
export function windowStats(points: Point[], today: string, days = 7): WindowStats {
  const from = addDays(today, -(days - 1));
  const priorFrom = addDays(from, -days);
  const priorTo = addDays(from, -1);
  const current = valuesBetween(points, from, today);
  const prior = valuesBetween(points, priorFrom, priorTo);
  const avg = average(current);
  const priorAvg = average(prior);
  const dated = points.filter((point) => point.value != null && point.date <= today);
  const last = dated.length ? dated[dated.length - 1] : null;
  return {
    latest: last?.value ?? null,
    latestDate: last?.date ?? null,
    avg,
    high: current.length ? Math.max(...current) : null,
    low: current.length ? Math.min(...current) : null,
    priorAvg,
    delta: avg != null && priorAvg != null ? avg - priorAvg : null,
  };
}

export function weeklyAverages(points: Point[], today: string, weeks = 8): number[] {
  const endMonday = addDays(today, -weekdayMon0(today));
  const result: number[] = [];
  for (let week = weeks - 1; week >= 0; week -= 1) {
    const start = addDays(endMonday, -7 * week);
    const end = addDays(start, 6);
    const avg = average(valuesBetween(points, start, end));
    if (avg != null) result.push(avg);
  }
  return result;
}

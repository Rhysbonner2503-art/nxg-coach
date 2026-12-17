/** Dates are calendar days in Europe/London, stored as YYYY-MM-DD. */

export function isoDate(date: Date, timeZone = "Europe/London"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

/** Monday = 0 … Sunday = 6. */
export function weekdayMon0(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  const sunday0 = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (sunday0 + 6) % 7;
}

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayMon0(iso));
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function ordinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  if (day % 10 === 1) return `${day}st`;
  if (day % 10 === 2) return `${day}nd`;
  if (day % 10 === 3) return `${day}rd`;
  return `${day}th`;
}

function parts(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return { year, month, day };
}

/** "22nd October", or "22nd October 2026" when the year is included. */
export function formatUk(iso: string, withYear = false): string {
  const { year, month, day } = parts(iso);
  const body = `${ordinal(day)} ${MONTHS[month - 1]}`;
  return withYear ? `${body} ${year}` : body;
}

export function formatPretty(iso: string): string {
  return formatUk(iso, false);
}

export function formatLong(iso: string): string {
  return formatUk(iso, true);
}

export function formatStamp(value: string): string {
  const [date, time] = value.split("T");
  const clock = time ? time.slice(0, 5) : "";
  return clock ? `${formatLong(date)}, ${clock}` : formatLong(date);
}

export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function daysBetween(earlier: string, later: string): number {
  const [y1, m1, d1] = earlier.split("-").map(Number);
  const [y2, m2, d2] = later.split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

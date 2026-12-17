const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function ordinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  if (day % 10 === 1) return `${day}st`;
  if (day % 10 === 2) return `${day}nd`;
  if (day % 10 === 3) return `${day}rd`;
  return `${day}th`;
}

export function formatUk(iso: string, withYear = true): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const body = `${ordinal(day)} ${MONTHS[month - 1]}`;
  return withYear ? `${body} ${year}` : body;
}

export function formatStamp(value: string): string {
  const [date, time] = value.split("T");
  const clock = time ? time.slice(0, 5) : "";
  return clock ? `${formatUk(date)}, ${clock}` : formatUk(date);
}

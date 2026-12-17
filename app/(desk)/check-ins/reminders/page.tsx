import Link from "next/link";
import { reminderList } from "@coach/db";
import { formatLong } from "@coach/shared";
import { chaseAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";

export default async function RemindersPage() {
  const session = await requireCoach();
  const data = await reminderList(await database(), session);
  return (
    <div className="stack">
      <div>
        <p className="kicker"><Link href="/check-ins">Check-ins</Link></p>
        <h1 className="h1">Who needs a reminder</h1>
        <p className="lede">Upcoming is {data.reminder === "off" ? "turned off" : data.reminder === "morning_of" ? "the morning a check-in is due" : "the day before and the morning it is due"}. Missed shows after {data.overdueAfter} day{data.overdueAfter === 1 ? "" : "s"}. Run reminders sends through the email and push adapters. With no keys set, those messages stay in the local log.</p>
      </div>
      <form action={chaseAction}>
        <button className="btn" type="submit">Run reminders now</button>
      </form>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Upcoming</h2>
        {data.upcoming.length === 0 ? <p className="empty">Nobody in that window.</p> : null}
        {data.upcoming.map((person) => (
          <div className="spread" key={person.id}>
            <Link href={`/clients/${person.id}/check-ins`}><strong>{person.name}</strong></Link>
            <span className="note">{person.reason} · {formatLong(person.dueOn)}</span>
          </div>
        ))}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Missed</h2>
        {data.missed.length === 0 ? <p className="empty">Nobody is past the missed reminder.</p> : null}
        {data.missed.map((person) => (
          <div className="spread" key={person.id}>
            <Link href={`/clients/${person.id}/check-ins`}><strong>{person.name}</strong></Link>
            <span className="note">{person.daysLate} days late · due {formatLong(person.dueOn)}</span>
          </div>
        ))}
      </section>
      <p className="note"><Link href="/check-ins/settings">Change the reminder settings</Link></p>
    </div>
  );
}

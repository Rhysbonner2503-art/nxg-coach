import Link from "next/link";
import { accountSettings, adaptiveBoard, listSchedules, reminderList } from "@coach/db";
import { DEMO_NUDGE_CLOCK, formatLong } from "@coach/shared";
import { adaptiveNudgeAction, adaptivePauseAction, chaseAction, mealReminderAction, mealScheduleAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";

export default async function RemindersPage({ searchParams }: {
  searchParams: Promise<{ sent?: string; suppressed?: string; duplicates?: string; adaptive?: string; adaptiveHeld?: string; adaptiveDuplicates?: string; clock?: string }>;
}) {
  const query = await searchParams;
  const session = await requireCoach();
  const db = await database();
  const data = await reminderList(db, session);
  const schedules = await listSchedules(db, session);
  const clock = query.clock || DEMO_NUDGE_CLOCK;
  const adaptive = await adaptiveBoard(db, (await accountSettings(db)).anchor_date, clock);
  return (
    <div className="stack">
      <div>
        <p className="kicker"><Link href="/check-ins">Check-ins</Link></p>
        <h1 className="h1">Who needs a reminder</h1>
        <p className="lede">Upcoming is {data.reminder === "off" ? "turned off" : data.reminder === "morning_of" ? "the morning a check-in is due" : "the day before and the morning it is due"}. Missed shows after {data.overdueAfter} day{data.overdueAfter === 1 ? "" : "s"}. Run reminders sends through the email and push adapters. With no keys set, those messages stay in the local log.</p>
      </div>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Adaptive nudges</h2>
        <p className="note">Quiet when a habit is already logged today or the last 7 days are at 80% or better. A nudge names only the pillar that slipped. Two a day at most, never the same pillar twice, and nothing during sleep.</p>
        {query.adaptive ? <p className="note">Last adaptive run at {clock}: {query.adaptive} sent, {query.adaptiveDuplicates ?? 0} already sent today, {query.adaptiveHeld ?? 0} held.</p> : null}
        <form action={adaptiveNudgeAction} className="row">
          <label className="field">Clock
            <select name="clock" defaultValue={clock}>
              <option value="12:30">12:30 · midday</option>
              <option value="08:30">08:30 · morning</option>
              <option value="23:10">23:10 · quiet hours</option>
            </select>
          </label>
          <button className="btn" type="submit">Run adaptive nudges now</button>
        </form>
        {adaptive.map((person) => (
          <article className="stack" key={person.id}>
            <div className="spread">
              <Link href={`/clients/${person.id}`}><strong>{person.name}</strong></Link>
              <span className={person.mode === "nudging" ? "pill watch" : "pill good"}>{person.headline}</span>
            </div>
            <div className="chips">
              {person.pills.map((pill) => (
                <span className={pill.quiet ? "pill good" : "pill watch"} key={pill.pillar}>{pill.label} {pill.metToday ? "today" : `${Math.round(pill.rolling * 100)}%`}</span>
              ))}
            </div>
            <p className="note">{person.reason}</p>
            <form action={adaptivePauseAction} className="row">
              <input type="hidden" name="clientId" value={person.id} />
              <label className="field"><span className="row"><input type="checkbox" name="paused" defaultChecked={person.paused} /> Pause adaptive nudges</span></label>
              <button className="btn" type="submit">Save</button>
            </form>
          </article>
        ))}
      </section>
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
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Meal timing</h2>
        <p className="note">Meals are spaced from wake until three hours before sleep. At each meal the phone asks them to eat. Fifteen minutes later it asks them to log it, and stays quiet if that meal is already logged.</p>
        {query.sent || query.suppressed ? <p className="note">Last run: {query.sent ?? 0} sent, {query.suppressed ?? 0} suppressed because the meal was logged, {query.duplicates ?? 0} already sent today.</p> : null}
        <form action={mealReminderAction} className="row">
          <label className="field">Clock
            <select name="clock" defaultValue="12:15">
              <option value="">London time now</option>
              <option value="08:00">08:00 · Meal 1</option>
              <option value="12:00">12:00 · Meal 2</option>
              <option value="12:15">12:15 · log nudge for Meal 2</option>
              <option value="16:00">16:00 · Meal 3</option>
              <option value="20:00">20:00 · Meal 4</option>
            </select>
          </label>
          <button className="btn" type="submit">Run meal reminders now</button>
        </form>
        {schedules.map((person) => (
          <form className="stack" key={person.id} action={mealScheduleAction}>
            <input type="hidden" name="clientId" value={person.id} />
            <strong>{person.name}</strong>
            <p className="note">{person.meals.map((meal) => `${meal.label} ${meal.time}`).join(" · ")}</p>
            <div className="grid2">
              <label className="field">Wake<input name="wake" type="time" defaultValue={person.wake} /></label>
              <label className="field">Sleep<input name="sleep" type="time" defaultValue={person.sleep} /></label>
              <label className="field">Meals
                <select name="count" defaultValue={String(person.count)}>
                  {[3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
            </div>
            <button className="btn" type="submit">Save meal times</button>
          </form>
        ))}
      </section>
      <p className="note"><Link href="/check-ins/settings">Change the reminder settings</Link></p>
    </div>
  );
}

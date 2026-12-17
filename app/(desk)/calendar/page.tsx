import Link from "next/link";
import { coachCalendar } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export default async function CalendarPage() {
    const session = await requireCoach();
    const calendar = await coachCalendar(await database(), session);
    const heads = calendar.week[0]?.days ?? [];
    return (<div>
      <h1 className="h1">Calendar</h1>
      <p className="lede">This week, from Monday. Today is {calendar.label}. Training, planned calories, steps and check-ins.</p>
      <div className="week" style={{ marginTop: 16 }}>
        <div className="cell head"/>
        {heads.map((day) => <div className="cell head" key={day.date}>{day.label.split(" ")[0]}{day.isToday ? " · today" : ""}</div>)}
        {calendar.week.map((client) => (<div key={client.id} style={{ display: "contents" }}>
            <div className="cell head"><Link href={`/clients/${client.id}`}>{client.name}</Link></div>
            {client.days.map((day) => (<div className="cell" key={day.date}>
                <div>{day.workout ? day.workout.name : "Rest"}</div>
                <div className="note">{day.kcal ? `${day.kcal} kcal` : ""}</div>
                <div className="note">{day.steps == null ? "" : `${day.steps} steps`}</div>
                {day.checkin ? <div className="note">Check-in {day.checkin}</div> : null}
              </div>))}
          </div>))}
      </div>
    </div>);
}

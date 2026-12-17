import { buildClientHome, clientOverview } from "@coach/db";
import { viewAsAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";
export default async function PreviewPage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const db = await database();
    const overview = await clientOverview(db, session, id);
    const home = await buildClientHome(db, {
        id,
        role: "client",
        name: overview.name,
        clientId: id,
        viewOnly: true,
    });
    return (<div className="split">
      <div className="stack">
        <div className="flag">This is the client home, read only. Protocol records are not in this payload.</div>
        <form action={viewAsAction}>
          <input type="hidden" name="clientId" value={id}/>
          <button className="btn" type="submit">Open the phone app as {overview.name}</button>
        </form>
        <p className="note">That opens the client app in view-only mode. Saving, messaging and deleting stay switched off.</p>
      </div>
      <div className="phone">
        <div className="screen">
          <p className="muted">{home.todayLabel}</p>
          <h2>{home.client.name.split(" ")[0]}</h2>
          <p className="muted">{home.client.phase} · {home.client.goal}</p>
          <div className="card">
            <strong>Check-in</strong>
            <p className="muted">{home.checkin ? `${home.checkin.status} · ${home.checkin.dueLabel}` : "None yet"}</p>
            {home.checkin?.feedback ? <p>{home.checkin.feedback}</p> : null}
          </div>
          <div className="card" style={{ marginTop: 10 }}>
            <strong>{home.workout ? home.workout.name : "Rest day"}</strong>
            <p className="muted">{home.dayPlan ? `${home.dayPlan.name} · ${home.dayPlan.totals.kcal} kcal · P ${home.dayPlan.totals.protein}` : "No meal plan"}</p>
          </div>
          <div className="card" style={{ marginTop: 10 }}>
            <strong>Today</strong>
            <p className="muted">Weight {home.daily?.weight_kg ?? "—"} kg · Steps {home.daily?.steps ?? "—"} · Sleep {home.daily?.sleep_hours ?? "—"} h</p>
          </div>
        </div>
      </div>
    </div>);
}

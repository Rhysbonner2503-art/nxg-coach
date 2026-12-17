import Link from "next/link";
import { headers } from "next/headers";
import { accountSettings, adaptiveFor, clientOverview, hydrationFor, latestHealth, mediaUrl, recoveryFor } from "@coach/db";
import { DEMO_NUDGE_CLOCK } from "@coach/shared";
import { inviteAction } from "@/app/actions";
import { DayCards } from "@/components/day-cards";
import { Pill, PoseFigure, kg, signed, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function OverviewPage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const db = await database();
    const client = await clientOverview(db, session, id);
    const health = await latestHealth(db, id);
    const anchor = (await accountSettings(db)).anchor_date;
    const hydration = await hydrationFor(db, id, anchor);
    const recovery = await recoveryFor(db, id, anchor);
    const adaptive = await adaptiveFor(db, id, anchor, DEMO_NUDGE_CLOCK);
    const headerList = await headers();
    const origin = `${headerList.get("x-forwarded-proto") ?? "http"}://${headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000"}`;
    return (<div className="stack">
      <div className="cards">
        <div className="card stat"><span>Weight</span><b>{kg(client.weight.latest)}</b><em>7-day avg {kg(client.weight.avg7)} · {signed(client.weight.delta, "kg")}</em></div>
        <div className="card stat"><span>Waist</span><b>{client.waist ? `${client.waist.value.toFixed(1)} cm` : "—"}</b><em>{client.waist?.delta == null ? "No earlier tape" : signed(client.waist.delta, "cm")}</em></div>
        <div className="card stat"><span>This week</span><b>{client.sessions.done}/{client.sessions.planned}</b><em>sessions logged</em></div>
        <div className="card stat"><span>Food</span><b>{client.nutrition.avgKcal ?? "—"}</b><em>{client.nutrition.targetKcal ? `vs ${client.nutrition.targetKcal} kcal · ${client.nutrition.compliance}%` : "No recent logs"}</em></div>
        <div className="card stat"><span>Steps</span><b>{client.steps.avg ?? "—"}</b><em>target {client.steps.target}</em></div>
        <div className="card stat"><span>Resting HR</span><b>{health?.resting_hr ?? "—"}</b><em>{health?.health_source ? `${health.health_source} · ${health.log_date}` : "No health sample yet"}</em></div>
      </div>
      <DayCards hydration={hydration} recovery={recovery} />
      {adaptive ? (
        <section className="card stack">
          <div className="spread">
            <p className="kicker">Adaptive nudges</p>
            <span className={adaptive.mode === "nudging" ? "pill watch" : "pill good"}>{adaptive.headline}</span>
          </div>
          <div className="chips">
            {adaptive.pills.map((pill) => (
              <span className={pill.quiet ? "pill good" : "pill watch"} key={pill.pillar}>{pill.label} {pill.metToday ? "today" : `${Math.round(pill.rolling * 100)}%`}</span>
            ))}
          </div>
          <p className="note">{adaptive.reason}</p>
        </section>
      ) : null}
      <div className="grid2">
        <section className="card stack">
          <h2 style={{ margin: 0 }}>Engagement, last 4 weeks</h2>
          {client.engagement.parts.map((part) => (<div key={part.key} className="spread">
              <span>{part.label}</span>
              <strong>{part.ratio == null ? "—" : `${Math.round(part.ratio * 100)}%`}</strong>
            </div>))}
          <Link href={`/clients/${id}/check-ins`}>Open check-ins</Link>
        </section>
        <section className="card stack">
          <h2 style={{ margin: 0 }}>Latest photos</h2>
          <div className="photos">
            {client.photos.map((photo) => (<div key={photo.pose}>
                <PoseFigure svg={photo.svg} image={photo.image_data} href={photo.media_id ? mediaUrl(photo.media_id) : undefined} label={photo.pose === "biceps" ? "Double biceps" : photo.pose}/>
                <div className="note">{photo.pose === "biceps" ? "Double biceps" : photo.pose}</div>
              </div>))}
          </div>
          {client.photos.length === 0 ? <p className="note">No photos yet.</p> : <Link href={`/clients/${id}/gallery`}>Gallery</Link>}
          {client.lastMessage ? <p><strong>{client.lastMessage.sender_role === "coach" ? "You" : client.name}:</strong> {client.lastMessage.body}</p> : null}
          <div className="row">
            <Link className="btn" href={`/messages?client=${id}`}>Message</Link>
            <form action={inviteAction}>
              <input type="hidden" name="origin" value={origin} />
              <input type="hidden" name="clientId" value={id} />
              <input type="hidden" name="email" value={client.email} />
              <button className="btn" type="submit">Email an invite</button>
            </form>
            <Link className="btn" href={`/clients/${id}/preview`}>View as client</Link>
            {client.protocolOnFile ? <Link className="btn" href={`/clients/${id}/protocol`}>Private protocol</Link> : null}
          </div>
          {client.checkin ? <Pill tone={statusTone(client.checkin.status)}>Check-in {client.checkin.status} · {client.checkin.dueLabel}</Pill> : null}
        </section>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Where the numbers live</h2>
        <div className="row">
          <Link href={`/clients/${id}/physique`}>Physique</Link>
          <Link href={`/clients/${id}/activity`}>Activity</Link>
          <Link href={`/clients/${id}/sleep`}>Sleep</Link>
          <Link href={`/clients/${id}/state`}>Soreness and energy</Link>
          <Link href={`/clients/${id}/nutrition`}>Nutrition</Link>
          <Link href={`/clients/${id}/training`}>Training</Link>
          <Link href={`/clients/${id}/calendar`}>Calendar</Link>
        </div>
      </section>
    </div>);
}

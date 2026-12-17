import Link from "next/link";
import { guideFor, listClients, listSubscriptions } from "@coach/db";
import { guideAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";
import { PageIntro, Pill, Ring, Spark, kg, signed, statusTone } from "@/components/ui";

export default async function ClientsPage({ searchParams }: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const query = await searchParams;
  const session = await requireCoach();
  const db = await database();
  const status = query.status ?? "active";
  const needle = (query.q ?? "").trim().toLowerCase();
  const subscriptions = await listSubscriptions(db, session);
  const billing = new Map(subscriptions.map((row) => [row.client_id, row.status]));
  const everyone = await listClients(db, session);
  const active = everyone.filter((client) => client.status === "active");
  const submitted = active.filter((client) => client.checkin?.status === "submitted").length;
  const due = active.filter((client) => client.checkin?.status === "due").length;
  const overdue = active.filter((client) => client.checkin?.status === "overdue").length;
  const atRisk = active.filter((client) => client.risk.length > 0 || client.engagement.band === "behind").length;
  const billingAlerts = subscriptions.filter((row) => row.status === "past_due" || row.status === "unpaid").length;
  const rows = everyone.filter((client) => {
    if (status !== "all" && client.status !== status) return false;
    if (needle && !`${client.name} ${client.goal ?? ""} ${client.tags.join(" ")}`.toLowerCase().includes(needle)) return false;
    return true;
  });
  return (
    <div>
      <PageIntro title="Desk" lede="Who needs you today, from a phone or a wide screen." />
      {(await guideFor(db, session.id)).coachDismissed ? (
        <form action={guideAction}><input type="hidden" name="dismissed" value="0" /><input type="hidden" name="back" value="/clients" /><button className="btn" type="submit">Open the desk guide</button></form>
      ) : (
        <section className="card stack">
          <h2 style={{ margin: 0 }}>Desk guide</h2>
          <p className="note">A short map. Hide it when you know the way around. You can open it again from here or from Settings.</p>
          <div className="guide">
            <Link href="/clients">1. Review the roster</Link>
            <Link href="/check-ins/settings">2. Set check-in schedules</Link>
            <Link href="/library/foods">3. Browse the food library</Link>
            <Link href="/library/supplements">4. Browse supplements and stacks</Link>
            <Link href="/preview">5. Preview the athlete app</Link>
            <Link href="/billing">6. Check billing</Link>
            <Link href="/check-ins/reminders">7. Check reminders</Link>
          </div>
          <form action={guideAction}><input type="hidden" name="back" value="/clients" /><button className="btn" type="submit">Hide this guide</button></form>
        </section>
      )}
      <div className="cards kpi">
        <div className="stat"><span>Active</span><b>{active.length}</b></div>
        <div className="stat"><span>Submitted</span><b>{submitted}</b><em className="muted">Due {due}</em></div>
        <div className="stat"><span>Overdue</span><b>{overdue}</b></div>
        <div className="stat"><span>At risk</span><b>{atRisk}</b></div>
        <div className="stat"><span>Billing</span><b>{billingAlerts}</b></div>
      </div>
      <div className="spread">
        <h2 className="h2">Roster</h2>
        <form className="search">
          <input name="q" defaultValue={query.q ?? ""} placeholder="Search athletes" />
          <input type="hidden" name="status" value={status} />
          <button className="btn" type="submit">Search</button>
        </form>
      </div>
      <div className="subnav">
        {["active", "inactive", "all"].map((item) => (
          <Link key={item} href={`/clients?status=${item}`} className={status === item ? "active" : ""}>{item}</Link>
        ))}
      </div>
      <div className="tablewrap desk-table">
        <table className="table">
          <thead>
            <tr>
              <th>Client</th><th>Check-in</th><th>Adherence</th><th>Weight</th><th>8 weeks</th><th>Risk</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((client) => {
              const review = client.checkin ? `/clients/${client.id}/check-ins/${client.checkin.id}` : `/clients/${client.id}`;
              const failed = billing.get(client.id) === "past_due" || billing.get(client.id) === "unpaid";
              return (
                <tr key={client.id}>
                  <td>
                    <Link href={`/clients/${client.id}`}><strong>{client.name}</strong></Link>
                    <div className="note">{client.goal}</div>
                  </td>
                  <td>{client.checkin ? <Pill tone={statusTone(client.checkin.status)}>{client.checkin.status}</Pill> : "—"}<div className="note">{client.checkin?.dueLabel}</div></td>
                  <td><Ring value={client.engagement.score} label={client.engagement.band} /></td>
                  <td className="num">{kg(client.weight.latest)}<div className="note">7-day {kg(client.weight.avg7)} · {signed(client.weight.delta, "kg")}</div></td>
                  <td><Spark values={client.spark} /></td>
                  <td>{client.risk.map((flag) => <div key={flag.id}>{flag.label}</div>)}{failed ? <div>Payment failed</div> : null}{!client.risk.length && !failed ? <span className="note">Clear</span> : null}</td>
                  <td><Link className="btn small" href={review}>Review</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="athlete-list">
        {rows.map((client) => {
          const review = client.checkin ? `/clients/${client.id}/check-ins/${client.checkin.id}` : `/clients/${client.id}`;
          const failed = billing.get(client.id) === "past_due" || billing.get(client.id) === "unpaid";
          return (
            <article className="card athlete" key={client.id}>
              <div className="athlete-top">
                <div>
                  <Link href={`/clients/${client.id}`}><strong>{client.name}</strong></Link>
                  <div className="note">{client.goal}</div>
                </div>
                <Ring value={client.engagement.score} label={client.engagement.band} />
              </div>
              <div className="row">
                {client.checkin ? <Pill tone={statusTone(client.checkin.status)}>{client.checkin.status}</Pill> : null}
                <span className="note">{client.checkin?.dueLabel}</span>
              </div>
              <div className="spread">
                <div className="num"><strong>{kg(client.weight.latest)}</strong><div className="note">{signed(client.weight.delta, "kg")} this week</div></div>
                <Spark values={client.spark} />
              </div>
              {client.risk.length || failed ? <div className="note">{[...client.risk.map((flag) => flag.label), failed ? "Payment failed" : ""].filter(Boolean).join(" · ")}</div> : null}
              <Link className="btn primary" href={review}>Open review</Link>
            </article>
          );
        })}
      </div>
      {rows.length === 0 ? <p className="empty">No clients in this view.</p> : null}
    </div>
  );
}

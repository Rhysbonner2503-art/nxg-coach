import Link from "next/link";
import { inbox } from "@coach/db";
import { PageIntro, Pill, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
const filters = [
    { id: "all", label: "All open" },
    { id: "submitted", label: "Waiting" },
    { id: "due", label: "Due" },
    { id: "overdue", label: "Overdue" },
    { id: "reviewed", label: "Reviewed" },
];
export default async function InboxPage({ searchParams }: {
    searchParams: Promise<{
        filter?: string;
    }>;
}) {
    const query = await searchParams;
    const session = await requireCoach();
    const data = await inbox(await database(), session);
    const filter = query.filter ?? "all";
    const rows = data.rows.filter((client) => filter === "all" || client.checkin?.status === filter);
    return (<div>
      <PageIntro title="Check-ins" lede="Who is waiting, who is due today, and who has gone past the day.">
        <Link className="btn" href="/check-ins/reminders">Reminders</Link>
        <Link className="btn" href="/check-ins/insights">Insights</Link>
        <Link className="btn" href="/check-ins/settings">Timing</Link>
      </PageIntro>
      <div className="cards">
        <div className="card stat"><span>Waiting on you</span><b>{data.waiting}</b><em>Oldest {data.oldest}</em></div>
        <div className="card stat"><span>Due today</span><b>{data.dueToday}</b><em>Wednesday is the demo day</em></div>
        <div className="card stat"><span>Overdue</span><b>{data.overdue}</b><em>Past the due date</em></div>
        <div className="card stat"><span>Reviewed this week</span><b>{data.reviewedThisWeek}</b><em>{data.submittedThisWeek} submitted</em></div>
      </div>
      <div className="subnav">
        {filters.map((item) => (<Link key={item.id} href={`/check-ins?filter=${item.id}`} className={filter === item.id ? "active" : ""}>{item.label}</Link>))}
      </div>
      <div className="tablewrap desk-table">
        <table className="table">
          <thead><tr><th>Client</th><th>Status</th><th>Due</th><th></th></tr></thead>
          <tbody>
            {rows.map((client) => (<tr key={client.id}>
                <td><Link href={`/clients/${client.id}`}><strong>{client.name}</strong></Link><div className="note">{client.goal}</div></td>
                <td>{client.checkin ? <Pill tone={statusTone(client.checkin.status)}>{client.checkin.status}</Pill> : "—"}</td>
                <td>{client.checkin?.dueLabel}</td>
                <td>{client.checkin ? <Link className="btn small" href={`/clients/${client.id}/check-ins/${client.checkin.id}`}>Open</Link> : null}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <div className="athlete-list">
        {rows.map((client) => (
          <article className="card athlete" key={client.id}>
            <div className="spread">
              <strong>{client.name}</strong>
              {client.checkin ? <Pill tone={statusTone(client.checkin.status)}>{client.checkin.status}</Pill> : null}
            </div>
            <div className="note">{client.goal} · {client.checkin?.dueLabel}</div>
            {client.checkin ? <Link className="btn primary" href={`/clients/${client.id}/check-ins/${client.checkin.id}`}>Open review</Link> : null}
          </article>
        ))}
      </div>
    </div>);
}

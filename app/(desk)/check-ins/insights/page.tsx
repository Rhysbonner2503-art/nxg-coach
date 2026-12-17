import Link from "next/link";
import { checkinInsights } from "@coach/db";
import { Pill, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function InsightsPage() {
    const session = await requireCoach();
    const data = await checkinInsights(await database(), session);
    const cards = [
        ["On time", data.onTime],
        ["Completion", data.completion],
        ["Missed", data.missed],
    ] as const;
    return (<div>
      <p className="kicker"><Link href="/check-ins">Check-ins</Link></p>
      <h1 className="h1">Insights</h1>
      <p className="lede">The last six weeks. {data.due} check-ins were due. Feedback takes {data.feedbackHours == null ? "—" : `${data.feedbackHours} hours`} on average once a check-in is in.</p>
      <div className="cards" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {cards.map(([label, item]) => (<div className="card stat" key={label}>
            <span>{label}</span>
            <b>{item.value}%</b>
            <em><Pill tone={statusTone(item.band)}>{item.band}</Pill></em>
          </div>))}
      </div>
    </div>);
}

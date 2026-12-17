import Link from "next/link";
import { listCheckins } from "@coach/db";
import { Pill, kg, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function CheckinsPage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const data = await listCheckins(await database(), session, id);
    return (<div className="stack">
      <p className="note">On time: {data.onTime == null ? "No submissions yet" : `${data.onTime}%`}</p>
      <table className="table">
        <thead><tr><th>Due</th><th>Status</th><th>Weight</th><th></th></tr></thead>
        <tbody>
          {data.rows.map((row) => (<tr key={row.id}>
              <td>{row.dueLabel}</td>
              <td><Pill tone={statusTone(row.status)}>{row.status}</Pill></td>
              <td>{kg(row.weight_kg)}</td>
              <td><Link href={`/clients/${id}/check-ins/${row.id}`}>Open</Link></td>
            </tr>))}
        </tbody>
      </table>
    </div>);
}

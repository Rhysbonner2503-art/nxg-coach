import { prospects } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export default async function ProspectsPage() {
    const session = await requireCoach();
    const rows = await prospects(await database(), session) as {
        id: string;
        name: string;
        email: string | null;
        stage: string;
        deal_gbp: number | null;
        notes: string | null;
    }[];
    return (<div>
      <h1 className="h1">Prospects</h1>
      <p className="lede">People who have not started yet. There is no public lead form in this version.</p>
      <table className="table" style={{ marginTop: 16 }}>
        <thead><tr><th>Name</th><th>Stage</th><th>Deal</th><th>Notes</th></tr></thead>
        <tbody>
          {rows.map((row) => (<tr key={row.id}>
              <td><strong>{row.name}</strong><div className="note">{row.email}</div></td>
              <td>{row.stage}</td>
              <td>{row.deal_gbp == null ? "—" : `£${row.deal_gbp}`}</td>
              <td>{row.notes}</td>
            </tr>))}
        </tbody>
      </table>
    </div>);
}

import Link from "next/link";
import { listClients } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export default async function ExportPage() {
    const session = await requireCoach();
    const clients = await listClients(await database(), session);
    return (<div className="stack">
      <div>
        <h1 className="h1">Export</h1>
        <p className="lede">A JSON file of the data. The coach download includes a private protocol when one exists. A client downloading their own data does not get that record.</p>
      </div>
      <p><a className="btn primary" href="/export/all">Download every client</a></p>
      <table className="table">
        <thead><tr><th>Client</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {clients.map((client) => (<tr key={client.id}>
              <td><Link href={`/clients/${client.id}`}>{client.name}</Link></td>
              <td>{client.status}</td>
              <td><a href={`/export/${client.id}`}>Download</a></td>
            </tr>))}
        </tbody>
      </table>
    </div>);
}

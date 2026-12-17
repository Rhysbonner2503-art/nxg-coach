import { listSupplementLibrary } from "@coach/db";
import { database } from "@/lib/auth";
export default async function SupplementsPage() {
    const rows = await listSupplementLibrary(await database());
    return (<div>
      <h1 className="h1">Supplements</h1>
      <p className="lede">The cupboard the plans are built from. Amounts live on the client plan, written by the coach.</p>
      <table className="table" style={{ marginTop: 16 }}>
        <thead><tr><th>Name</th><th>Brand</th><th>Category</th><th>Unit</th></tr></thead>
        <tbody>
          {rows.map((row) => (<tr key={row.id}><td>{row.name}</td><td>{row.brand ?? "—"}</td><td>{row.category}</td><td>{row.unit}</td></tr>))}
        </tbody>
      </table>
    </div>);
}

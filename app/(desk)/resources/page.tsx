import { resources } from "@coach/db";
import { database } from "@/lib/auth";
export default async function ResourcesPage() {
    const rows = await resources(await database());
    return (<div className="stack">
      <div>
        <h1 className="h1">Resources</h1>
        <p className="lede">Notes you can hand to a client. They are demo text.</p>
      </div>
      {rows.map((row) => (<article className="card" key={row.id}>
          <p className="kicker">{row.kind}</p>
          <h2 style={{ margin: "4px 0 8px" }}>{row.title}</h2>
          <p>{row.body}</p>
        </article>))}
    </div>);
}

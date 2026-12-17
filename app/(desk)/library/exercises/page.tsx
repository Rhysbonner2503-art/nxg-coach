import { listExercises } from "@coach/db";
import { database } from "@/lib/auth";
export default async function ExercisesPage({ searchParams }: {
    searchParams: Promise<{
        q?: string;
    }>;
}) {
    const query = await searchParams;
    const rows = await listExercises(await database(), query.q ?? "");
    return (<div>
      <div className="spread">
        <div>
          <h1 className="h1">Exercises</h1>
          <p className="lede">{rows.length} generic exercises. Enough to build a programme. It is not a 700-exercise catalogue.</p>
        </div>
        <form className="search">
          <input name="q" defaultValue={query.q ?? ""} placeholder="Search"/>
          <button className="btn" type="submit">Search</button>
        </form>
      </div>
      <table className="table" style={{ marginTop: 16 }}>
        <thead><tr><th>Exercise</th><th>Muscle</th><th>Equipment</th></tr></thead>
        <tbody>
          {rows.map((row) => (<tr key={row.id}><td>{row.name}</td><td>{row.muscle}</td><td>{row.equipment ?? "—"}</td></tr>))}
        </tbody>
      </table>
    </div>);
}

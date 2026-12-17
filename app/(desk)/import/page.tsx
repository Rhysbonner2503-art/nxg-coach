import { importAction } from "@/app/actions";
import { requireCoach } from "@/lib/auth";

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ clients?: string; plans?: string; weights?: string; error?: string }> }) {
  await requireCoach();
  const query = await searchParams;
  const done = query.clients != null;
  return (
    <div className="stack">
      <div>
        <h1 className="h1">Import</h1>
        <p className="lede">Bring in clients, meal plans, programmes, supplements, check-ins and weights from a private JSON file later. This build only accepts addresses ending in @demo.coachapp.test, so a real client file is refused.</p>
      </div>
      {done ? <div className="flag">Imported {query.clients} new clients, {query.plans} meal plans and {query.weights} weights. Still demo data.</div> : null}
      <form className="card stack" action={importAction}>
        <label className="field">JSON file
          <input name="file" type="file" accept="application/json,.json" required />
        </label>
        <button className="btn primary" type="submit">Import the file</button>
      </form>
      <p className="note"><a href="/api/import-sample">Download the fake sample file</a> and try it here. It adds Pat Demo, not a real person.</p>
    </div>
  );
}

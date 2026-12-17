import Link from "next/link";
import { listClientLinks, listSupplementTemplates, searchSupplements } from "@coach/db";
import { stackAction, stackTemplateAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";

const CATEGORIES = ["Performance", "Health & Organ Support", "Vitamins & Minerals", "Sleep & Stress", "Digestion", "Intra-Workout & Electrolytes"];

export default async function SupplementsPage({ searchParams }: {
    searchParams: Promise<{ q?: string; category?: string }>;
}) {
    const query = await searchParams;
    const session = await requireCoach();
    const db = await database();
    const [rows, clients, templates] = await Promise.all([
        searchSupplements(db, query.q ?? "", query.category ?? ""),
        listClientLinks(db, session),
        listSupplementTemplates(db, session),
    ]);
    return (
      <div className="stack">
        <div>
          <h1 className="h1">Supplements</h1>
          <p className="lede">A UK physique cupboard. Pick an item, write the dose the client is actually taking, and it lands on their stack. The app does not invent a dose.</p>
        </div>
        <form className="search" action="/library/supplements">
          <input name="q" defaultValue={query.q ?? ""} placeholder="Search creatine, magnesium…" />
          {query.category ? <input type="hidden" name="category" value={query.category} /> : null}
          <button className="btn" type="submit">Search</button>
        </form>
        <div className="chips">
          <Link href="/library/supplements">All</Link>
          {CATEGORIES.map((category) => <Link key={category} href={`/library/supplements?category=${encodeURIComponent(category)}`} className={query.category === category ? "on" : ""}>{category}</Link>)}
        </div>
        <form className="card stack" action={stackTemplateAction}>
          <h2 style={{ margin: 0 }}>Templates</h2>
          <label className="field">Client
            <select name="clientId">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select>
          </label>
          <label className="field">Apply a template
            <select name="templateId">{templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select>
          </label>
          <button className="btn" type="submit">Apply template</button>
          <label className="field">Or save that client's current stack as a template
            <input name="name" placeholder="Template name" />
          </label>
          <button className="btn" name="mode" value="save" type="submit">Save as template</button>
        </form>
        <p className="note">{rows.length} items</p>
        {rows.map((row) => (
          <article className="card stack" key={row.id}>
            <div>
              <p className="kicker">{row.category}</p>
              <h2 style={{ margin: 0 }}>{row.name}</h2>
              <p className="note">{row.typical_dose} · {row.unit}. {row.detail}</p>
            </div>
            <form className="stack" action={stackAction}>
              <input type="hidden" name="supplementId" value={row.id} />
              <div className="grid2">
                <label className="field">Client
                  <select name="clientId">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select>
                </label>
                <label className="field">Dose<input name="amount" defaultValue={row.typical_dose ?? ""} required /></label>
                <label className="field">Timing<input name="timing" placeholder="With breakfast" /></label>
                <label className="field">Note<input name="notes" placeholder="Optional" /></label>
              </div>
              <button className="btn" type="submit">Add to stack</button>
            </form>
          </article>
        ))}
      </div>
    );
}

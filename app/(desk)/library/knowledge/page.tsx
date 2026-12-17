import Link from "next/link";
import { listKnowledge } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";

export default async function KnowledgePage({ searchParams }: {
  searchParams: Promise<{ q?: string; guide?: string }>;
}) {
  const query = await searchParams;
  await requireCoach();
  const rows = await listKnowledge(await database(), query.q ?? "", query.guide ?? "");
  const guides = ["Gut Health, Sleep & Biofeedback", "What Foods Do", "Approved Food Sources"];
  return (
    <div className="stack">
      <div>
        <h1 className="h1">Knowledge bank</h1>
        <p className="lede">The house notes on gut health, sleep, what the foods are doing, and the approved sources. Athletes can search the same pages from the phone.</p>
      </div>
      <form className="search" action="/library/knowledge">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search sleep, rice, protein…" />
        {query.guide ? <input type="hidden" name="guide" value={query.guide} /> : null}
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="chips">
        <Link href="/library/knowledge">All</Link>
        {guides.map((guide) => <Link key={guide} href={`/library/knowledge?guide=${encodeURIComponent(guide)}`} className={query.guide === guide ? "on" : ""}>{guide}</Link>)}
      </div>
      {rows.map((row) => (
        <article className="card stack" key={row.id}>
          <p className="kicker">{row.guide}</p>
          <h2 style={{ margin: 0 }}>{row.title}</h2>
          <p>{row.body}</p>
        </article>
      ))}
    </div>
  );
}

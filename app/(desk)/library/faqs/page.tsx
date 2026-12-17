import Link from "next/link";
import { listFaqs } from "@coach/db";
import { deleteFaqAction, faqAction, moveFaqAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";

export default async function FaqsPage({ searchParams }: {
    searchParams: Promise<{ q?: string; category?: string }>;
}) {
    const query = await searchParams;
    const session = await requireCoach();
    const rows = await listFaqs(await database(), session, query.q ?? "");
    const categories = [...new Set(rows.map((row) => row.category))];
    const shown = query.category ? rows.filter((row) => row.category === query.category) : rows;
    return (
      <div className="stack">
        <div>
          <p className="kicker"><Link href="/resources">Resources</Link></p>
          <h1 className="h1">FAQs</h1>
          <p className="lede">Answers the athlete can search from the phone. Unpublished answers stay on the desk.</p>
        </div>
        <form className="search" action="/library/faqs">
          <input name="q" defaultValue={query.q ?? ""} placeholder="Search the questions" />
          <button className="btn" type="submit">Search</button>
        </form>
        <div className="chips">
          <Link href="/library/faqs">All</Link>
          {categories.map((category) => <Link key={category} href={`/library/faqs?category=${encodeURIComponent(category)}`}>{category}</Link>)}
        </div>
        <form className="card stack" action={faqAction}>
          <h2 style={{ margin: 0 }}>New answer</h2>
          <div className="grid2">
            <label className="field">Category<input name="category" required placeholder="The scale" /></label>
            <label className="field"><span className="row"><input type="checkbox" name="published" defaultChecked /> Published</span></label>
          </div>
          <label className="field">Question<input name="question" required /></label>
          <label className="field">Answer<textarea name="answer" required /></label>
          <button className="btn primary" type="submit">Add FAQ</button>
        </form>
        {shown.map((row) => (
          <article className="card stack" key={row.id}>
            <form className="stack" action={faqAction}>
              <input type="hidden" name="id" value={row.id} />
              <div className="grid2">
                <label className="field">Category<input name="category" defaultValue={row.category} /></label>
                <label className="field"><span className="row"><input type="checkbox" name="published" defaultChecked={row.published === 1} /> Published</span></label>
              </div>
              <label className="field">Question<input name="question" defaultValue={row.question} /></label>
              <label className="field">Answer<textarea name="answer" defaultValue={row.answer} /></label>
              <button className="btn primary" type="submit">Save</button>
            </form>
            <div className="row">
              <form action={moveFaqAction}><input type="hidden" name="id" value={row.id} /><input type="hidden" name="direction" value="up" /><button className="btn" type="submit">Up</button></form>
              <form action={moveFaqAction}><input type="hidden" name="id" value={row.id} /><input type="hidden" name="direction" value="down" /><button className="btn" type="submit">Down</button></form>
              <form action={deleteFaqAction}><input type="hidden" name="id" value={row.id} /><button className="btn danger" type="submit">Delete</button></form>
            </div>
          </article>
        ))}
      </div>
    );
}

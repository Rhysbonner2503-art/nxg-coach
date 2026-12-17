import Link from "next/link";
import { listCheckinTemplates, listNutritionTemplates, listProgrammeTemplates, listSupplementTemplates } from "@coach/db";
import { Pill } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function TemplatesPage() {
    const session = await requireCoach();
    const db = await database();
    const nutrition = await listNutritionTemplates(db, session);
    const programmes = await listProgrammeTemplates(db, session);
    const supplements = await listSupplementTemplates(db, session);
    const checkins = await listCheckinTemplates(db, session);
    return (<div className="stack">
      <div>
        <h1 className="h1">Templates</h1>
        <p className="lede">Plans, programmes, supplements and the weekly form. A client copy is its own plan, still pointing at the same foods.</p>
      </div>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Nutrition</h2>
        {nutrition.map((plan) => (<div className="spread" key={plan.id}>
            <div>
              <Link href={`/templates/nutrition/${plan.id}`}><strong>{plan.name}</strong></Link>
              <div className="note">{plan.tags} · {plan.status}</div>
            </div>
            <Pill tone={plan.check.ok ? "good" : "overdue"}>{plan.check.ok ? "Totals match" : "Needs a look"}</Pill>
          </div>))}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Training</h2>
        {programmes.map((programme) => (<div className="spread" key={programme.id}>
            <Link href={`/templates/training/${programme.id}`}><strong>{programme.name}</strong></Link>
            <span className="note">{programme.focus}</span>
          </div>))}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Supplements</h2>
        {supplements.map((plan) => (<Link key={plan.id} href={`/templates/supplements/${plan.id}`}><strong>{plan.name}</strong></Link>))}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Check-in forms</h2>
        {checkins.map((template) => (<div className="spread" key={template.id}>
            <Link href={`/templates/check-ins/${template.id}`}><strong>{template.name}</strong></Link>
            <Pill tone={template.status === "in_use" ? "good" : "draft"}>{template.status.replace("_", " ")}</Pill>
          </div>))}
      </section>
    </div>);
}

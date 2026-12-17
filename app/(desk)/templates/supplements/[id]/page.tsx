import { supplementPlan } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export default async function SupplementTemplatePage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const plan = await supplementPlan(await database(), session, id);
    return (<section className="card stack">
      <h1 className="h1">{plan.name}</h1>
      <p className="note">{plan.notes}</p>
      {plan.items.map((item) => (<div className="spread" key={item.id}>
          <div><strong>{item.name}</strong><div className="note">{item.timing}</div></div>
          <span>{item.amount}</span>
        </div>))}
    </section>);
}

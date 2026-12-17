import { clientOverview, getPlan, listFoods, listNutritionTemplates } from "@coach/db";
import { NutritionBuilder, TemplateAssign } from "@/components/builders";
import { database, requireCoach } from "@/lib/auth";
export default async function NutritionPage({ params, searchParams }: {
    params: Promise<{
        id: string;
    }>;
    searchParams: Promise<{
        q?: string;
    }>;
}) {
    const { id } = await params;
    const query = await searchParams;
    const session = await requireCoach();
    const db = await database();
    const templates = (await listNutritionTemplates(db, session)).map((plan) => ({ id: plan.id, name: plan.name }));
    const planId = (await clientOverview(db, session, id)).profile.nutrition_plan_id;
    const q = query.q ?? "";
    return (<div className="stack">
      <div>
        <p className="kicker">Meal plan builder</p>
        <h1 className="h1">Nutrition</h1>
      </div>
      <TemplateAssign clientId={id} kind="nutrition" templates={templates}/>
      {planId ? <NutritionBuilder plan={await getPlan(db, session, planId)} foods={(await listFoods(db, q)).slice(0, 30)} query={q}/> : <p className="empty">No meal plan yet. Copy a template to start the builder.</p>}
    </div>);
}

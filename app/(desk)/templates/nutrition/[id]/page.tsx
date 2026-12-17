import { getPlan, listFoods } from "@coach/db";
import { NutritionBuilder } from "@/components/builders";
import { database, requireCoach } from "@/lib/auth";
export default async function NutritionTemplatePage({ params, searchParams }: {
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
    const q = query.q ?? "";
    return <NutritionBuilder plan={await getPlan(db, session, id)} foods={(await listFoods(db, q)).slice(0, 30)} query={q}/>;
}

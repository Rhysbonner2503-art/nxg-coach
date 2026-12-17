import { exportClient } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, ctx: {
    params: Promise<{
        id: string;
    }>;
}) {
    const session = await requireCoach();
    const { id } = await ctx.params;
    const data = await exportClient(await database(), session, id);
    return new Response(JSON.stringify(data, null, 2), {
        headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="coach-app-${id}.json"`,
        },
    });
}

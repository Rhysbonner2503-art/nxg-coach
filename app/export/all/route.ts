import { exportAll } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() {
    const session = await requireCoach();
    const data = await exportAll(await database(), session);
    return new Response(JSON.stringify(data, null, 2), {
        headers: {
            "Content-Type": "application/json",
            "Content-Disposition": "attachment; filename=\"coach-app-all-clients.json\"",
        },
    });
}

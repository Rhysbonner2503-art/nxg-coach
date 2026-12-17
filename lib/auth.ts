import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDatabase, sessionFromToken, type Session } from "@coach/db";
export async function database() {
    return getDatabase();
}
export async function currentSession() {
    const jar = await cookies();
    return sessionFromToken(await database(), jar.get("coach_session")?.value);
}
export async function requireCoach() {
    const session = await currentSession();
    if (!session || session.role !== "coach" || session.viewOnly)
        redirect("/login");
    return session;
}

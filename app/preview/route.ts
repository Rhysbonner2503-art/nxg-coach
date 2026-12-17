import { redirect } from "next/navigation";
import { createViewAs, listClients } from "@coach/db";
import { database, requireCoach } from "@/lib/auth";

export async function GET() {
  const session = await requireCoach();
  const db = await database();
  const clients = await listClients(db, session);
  const client = clients.find((row) => row.status === "active") ?? clients[0];
  if (!client) redirect("/clients");
  const token = await createViewAs(db, session, client.id);
  redirect(`/phone/?viewAs=${token}`);
}

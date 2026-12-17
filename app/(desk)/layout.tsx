import { accountSettings, listClients, notificationsFor, threads } from "@coach/db";
import { formatPretty } from "@coach/shared";
import { Shell } from "@/components/shell";
import { database, requireCoach } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function DeskLayout({ children }: {
    children: React.ReactNode;
}) {
    const session = await requireCoach();
    const db = await database();
    const settings = await accountSettings(db);
    const clients = (await listClients(db, session)).map((client) => ({ id: client.id, name: client.name }));
    const unread = (await threads(db, session)).reduce((sum, thread) => sum + thread.unread, 0);
    return (<Shell name={session.name} business={settings.business_name} todayLabel={formatPretty(settings.anchor_date)} unread={unread} notes={await notificationsFor(db, session)} clients={clients}>
      {children}
    </Shell>);
}

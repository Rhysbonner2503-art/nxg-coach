import Link from "next/link";
import { accountSettings } from "@coach/db";
import { SettingsForm } from "@/components/settings-form";
import { database } from "@/lib/auth";
export default async function CheckinSettingsPage() {
    return (<div className="stack">
      <p className="kicker"><Link href="/check-ins">Check-ins</Link></p>
      <h1 className="h1">When check-ins go out</h1>
      <SettingsForm settings={await accountSettings(await database())}/>
    </div>);
}

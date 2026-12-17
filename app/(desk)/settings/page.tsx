import Link from "next/link";
import { accountSettings, dataBackend, guideFor } from "@coach/db";
import { guideAction } from "@/app/actions";
import { SettingsForm } from "@/components/settings-form";
import { database, requireCoach } from "@/lib/auth";
export default async function SettingsPage() {
    const session = await requireCoach();
    const db = await database();
    const settings = await accountSettings(db);
    const guide = await guideFor(db, session.id);
    return (<div className="stack">
      <div>
        <h1 className="h1">Settings</h1>
        <p className="lede">{settings.coach_name} · {settings.currency} · week starts {settings.week_starts} · {settings.timezone}</p>
      </div>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Desk guide</h2>
        <p className="note">{guide.coachDismissed ? "The map is hidden on the desk." : "The map is showing on the desk."}</p>
        <form action={guideAction}>
          <input type="hidden" name="back" value="/settings" />
          <input type="hidden" name="dismissed" value={guide.coachDismissed ? "0" : "1"} />
          <button className="btn" type="submit">{guide.coachDismissed ? "Show the desk guide" : "Hide the desk guide"}</button>
        </form>
      </section>
      <SettingsForm settings={settings}/>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>What this build is running on</h2>
        <p>Data backend: {dataBackend() === "postgres" ? "the app database" : "a local database on this machine"}.</p>
        <p>Payments: not connected. The app sells nothing. Stripe keys stay empty until you add them.</p>
        <p><Link href="/privacy">Privacy notice draft</Link></p>
      </section>
    </div>);
}

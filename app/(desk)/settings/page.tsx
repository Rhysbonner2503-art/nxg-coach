import Link from "next/link";
import { accountSettings, dataBackend } from "@coach/db";
import { SettingsForm } from "@/components/settings-form";
import { database } from "@/lib/auth";
export default async function SettingsPage() {
    const settings = await accountSettings(await database());
    return (<div className="stack">
      <div>
        <h1 className="h1">Settings</h1>
        <p className="lede">{settings.coach_name} · {settings.currency} · week starts {settings.week_starts} · {settings.timezone}</p>
      </div>
      <SettingsForm settings={settings}/>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>What this build is running on</h2>
        <p>Data backend: {dataBackend() === "postgres" ? "the app database" : "a local database on this machine"}.</p>
        <p>Payments: not connected. The app sells nothing. Stripe keys stay empty until you add them.</p>
        <p><Link href="/privacy">Privacy notice draft</Link></p>
      </section>
    </div>);
}

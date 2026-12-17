import type { accountSettings } from "@coach/db";
import { settingsAction } from "@/app/actions";

export function SettingsForm({ settings }: { settings: Awaited<ReturnType<typeof accountSettings>> }) {
  return (
    <form className="card stack" action={settingsAction} style={{ maxWidth: 640 }}>
      <label className="field">Business name
        <input name="businessName" defaultValue={settings.business_name} />
      </label>
      <div className="grid2">
        <label className="field">Check-in time
          <input name="checkinTime" type="time" defaultValue={settings.checkin_time} />
        </label>
        <label className="field">Upcoming check-in reminder
          <select name="reminder" defaultValue={settings.reminder}>
            <option value="off">Off</option>
            <option value="day_before">The day before</option>
            <option value="morning_of">The morning it is due</option>
          </select>
        </label>
        <label className="field">Missed check-in, after this many days
          <input name="remindOverdueDays" type="number" min="1" defaultValue={settings.remind_overdue_days ?? 1} />
        </label>
        <label className="field">Missed streak that flags risk
          <input name="missedAfter" type="number" min="1" defaultValue={settings.missed_after} />
        </label>
        <label className="field">Quiet days that flag risk
          <input name="silentAfter" type="number" min="1" defaultValue={settings.silent_after} />
        </label>
      </div>
      <label className="field">Privacy policy URL
        <input name="privacyPolicyUrl" defaultValue={settings.privacy_policy_url ?? ""} placeholder="https://…" />
      </label>
      <p className="note">Units are fixed for this build: kilograms, centimetres, millilitres, pounds sterling. The week starts Monday. Time zone is Europe/London. Reminders stay on the desk. Nothing is emailed, texted, or pushed to a phone.</p>
      <button className="btn primary" type="submit">Save settings</button>
    </form>
  );
}

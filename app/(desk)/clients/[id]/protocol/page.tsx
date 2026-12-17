import { listProtocol } from "@coach/db";
import { deleteProtocolAction, protocolAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";
export default async function ProtocolPage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const rows = await listProtocol(await database(), session, id);
    return (<div className="stack">
      <div className="flag">
        Private coach record. It is not shown in the client app, the client export, or view-as-client. This is a note of what the client asked to keep on file. The app does not suggest a dose.
      </div>
      {rows.map((row) => (<form className="card stack" key={row.id} action={protocolAction}>
          <input type="hidden" name="id" value={row.id}/>
          <input type="hidden" name="clientId" value={id}/>
          <div className="grid2">
            <label className="field">Compound<input name="compound" defaultValue={row.compound} required/></label>
            <label className="field">Dose<input name="dose" defaultValue={row.dose} required/></label>
            <label className="field">Frequency<input name="frequency" defaultValue={row.frequency} required/></label>
            <label className="field">Start<input name="startDate" type="date" defaultValue={row.start_date} required/></label>
            <label className="field">End<input name="endDate" type="date" defaultValue={row.end_date ?? ""}/></label>
          </div>
          <label className="field">Notes<textarea name="notes" defaultValue={row.notes ?? ""}/></label>
          <div className="row">
            <button className="btn primary" type="submit">Save record</button>
          </div>
          <button className="btn danger" type="submit" formAction={deleteProtocolAction}>Remove</button>
        </form>))}
      <form className="card stack" action={protocolAction}>
        <h2 style={{ margin: 0 }}>Add a record</h2>
        <input type="hidden" name="clientId" value={id}/>
        <div className="grid2">
          <label className="field">Compound<input name="compound" required/></label>
          <label className="field">Dose<input name="dose" required/></label>
          <label className="field">Frequency<input name="frequency" required/></label>
          <label className="field">Start<input name="startDate" type="date" required/></label>
          <label className="field">End<input name="endDate" type="date"/></label>
        </div>
        <label className="field">Notes<textarea name="notes"/></label>
        <button className="btn primary" type="submit">Save record</button>
      </form>
    </div>);
}

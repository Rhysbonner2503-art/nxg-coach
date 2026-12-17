import { listCompounds, listMarkers, listProtocol } from "@coach/db";
import { markerMatches } from "@coach/shared";
import { ProtocolForm } from "@/components/protocol-form";
import { database, requireCoach } from "@/lib/auth";

export default async function ProtocolPage({ params }: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const db = await database();
    const [rows, compounds, markers] = await Promise.all([
        listProtocol(db, session, id),
        listCompounds(db, session),
        listMarkers(db, session, id),
    ]);
    const weekly = rows.reduce((sum, row) => sum + (row.weekly_mg ?? 0), 0);
    return (
      <div className="stack">
        <div className="flag">
          Private coach record. It is not shown in the client app, the client export, or view-as-client. This is a note of what the client asked to keep on file. The app does not suggest a dose.
        </div>
        <section className="card">
          <p className="kicker">On file</p>
          <p className="h2">{weekly ? `${weekly} mg across the week` : "No weekly mg total yet"}</p>
          <p className="note">Milligrams are added from the dose and how often it is written. IU and mcg stay listed on the record and are not folded into that total.</p>
        </section>
        {rows.map((row) => {
            const compound = compounds.find((item) => item.id === row.compound_id);
            const watched = compound?.markers.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
            const linked = markers.filter((marker) => markerMatches(watched.join(", "), marker.label));
            return (
              <div className="stack" key={row.id}>
                {linked.length ? (
                  <div className="card">
                    <p className="note">Markers on file for {row.compound}</p>
                    {linked.map((marker) => <p key={marker.id}>{marker.label}: {marker.value} <span className="note">{marker.taken_on}</span></p>)}
                  </div>
                ) : null}
                <ProtocolForm compounds={compounds} clientId={id} row={row} />
              </div>
            );
        })}
        <ProtocolForm compounds={compounds} clientId={id} />
      </div>
    );
}

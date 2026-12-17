import { notFound } from "next/navigation";
import { clientHeader } from "@coach/db";
import { ClientSubnav } from "@/components/shell";
import { Pill, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function ClientLayout({ children, params }: {
    children: React.ReactNode;
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const client = await clientHeader(await database(), session, id).catch((error: unknown) => {
        if (error instanceof Error && error.name === "NotFound")
            notFound();
        throw error;
    });
    return (<div className="clientpage">
      <div className="clienthead">
        <div className="spread">
        <div>
          <p className="kicker">{client.phase} · {client.payment}</p>
          <h1 className="h1">{client.name}</h1>
          <p className="lede">{client.goal}</p>
        </div>
        <div className="row">
          <Pill tone={statusTone(client.status)}>{client.status}</Pill>
          <Pill tone={statusTone(client.engagement.band)}>{client.engagement.score}</Pill>
          {client.checkin ? <Pill tone={statusTone(client.checkin.status)}>{client.checkin.status}</Pill> : null}
        </div>
        </div>
      </div>
      {client.risk.length ? <div className="flag bad">{client.risk.map((flag) => flag.label).join(" · ")}</div> : null}
      <ClientSubnav clientId={id}/>
      {children}
    </div>);
}

import { clientOverview, getProgramme, listExercises, listProgrammeTemplates } from "@coach/db";
import { ProgrammeBuilder, TemplateAssign } from "@/components/builders";
import { database, requireCoach } from "@/lib/auth";
export default async function TrainingPage({ params, searchParams }: {
    params: Promise<{
        id: string;
    }>;
    searchParams: Promise<{
        q?: string;
    }>;
}) {
    const { id } = await params;
    const query = await searchParams;
    const session = await requireCoach();
    const db = await database();
    const templates = (await listProgrammeTemplates(db, session)).map((programme) => ({ id: programme.id, name: programme.name }));
    const programmeId = (await clientOverview(db, session, id)).profile.programme_id;
    return (<div className="stack">
      <div>
        <p className="kicker">Training programme builder</p>
        <h1 className="h1">Training</h1>
      </div>
      <TemplateAssign clientId={id} kind="training" templates={templates}/>
      {programmeId ? <ProgrammeBuilder programme={await getProgramme(db, session, programmeId)} exercises={await listExercises(db, query.q ?? "")}/> : <p className="empty">No programme yet. Copy a template to start the builder.</p>}
    </div>);
}
